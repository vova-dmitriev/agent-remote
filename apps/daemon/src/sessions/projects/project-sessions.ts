import { CodedError, type Command, CommandActionType, ErrorCode, type ProjectSession } from '@protocol';
import { readdir, realpath } from 'node:fs/promises';
import { join } from 'node:path';
import type { ProjectSessionsPort } from '../../domain/ports/session-names.js';
import { logDebug } from '../../diagnostics/log.js';

type CreateAction = Extract<Command['action'], { type: typeof CommandActionType.CreateSession }>;

/** The most projects the snapshot lists. */
const MAX_PROJECTS = 200;

interface ProjectSessionsDeps {
  /** The directory whose subdirectories are the projects (REMOTE_PROJECTS_ROOT); none offers no projects. */
  root: string | undefined;
  /** Without a root (a Mac): the folders its owner recently worked in, newest first. */
  recent?: () => Promise<string[]>;
  monitor: { setProjects(paths: string[]): void };
  create: (action: CreateAction) => Promise<string>;
  /** Names a new session in its agent. */
  rename?: (sessionId: string, title: string) => Promise<unknown>;
  /** Sends a new session its first prompt once it can take one; returns at once. */
  prompt?: (sessionId: string, text: string) => void;
}

/**
 * The projects an owner can start a session in though no session runs there: a shared machine's (a Linux VM) root
 * subdirectories, or a Mac's recent session folders, listed on the snapshot. A session starts only in a listed project.
 */
export class ProjectSessions implements ProjectSessionsPort {
  private projects: readonly string[] = [];

  constructor(private readonly deps: ProjectSessionsDeps) {}

  async refresh() {
    const { root, recent, monitor } = this.deps;

    if (!root) {
      if (recent) {
        this.projects = await recent().then(
          (folders) => folders.slice(0, MAX_PROJECTS),
          (error: unknown) => {
            logDebug('sessions/project-sessions', error);

            return [];
          },
        );

        monitor.setProjects([...this.projects]);
      }

      return;
    }

    try {
      const entries = await readdir(root, { withFileTypes: true });

      const directories = entries
        .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
        .map((entry) => join(root, entry.name));

      this.projects = (await Promise.all(directories.map((path) => realpath(path))))
        .sort((a, b) => a.localeCompare(b))
        .slice(0, MAX_PROJECTS);
    } catch (error) {
      logDebug('sessions/project-sessions', error);
      this.projects = [];
    }

    monitor.setProjects([...this.projects]);
  }

  async create(session: ProjectSession): Promise<string> {
    // The real path: a path through `..` or a link reaches a listed project only if it is one.
    const cwd = await realpath(session.cwd).catch(() => undefined); // ignore: a missing directory is no listed project

    if (!cwd || !this.projects.includes(cwd)) {
      throw new CodedError(ErrorCode.INVALID_PROJECT);
    }

    const id = await this.deps.create({
      type: CommandActionType.CreateSession,
      provider: session.provider,
      cwd,
      ...(session.model ? { model: session.model } : {}),
      ...(session.resume ? { resume: session.resume } : {}),
    });

    if (session.title && this.deps.rename) {
      await this.deps.rename(id, session.title).catch((error: unknown) => {
        logDebug('sessions/project-sessions', error);
      });
    }

    if (session.prompt) {
      this.deps.prompt?.(id, session.prompt);
    }

    return id;
  }
}
