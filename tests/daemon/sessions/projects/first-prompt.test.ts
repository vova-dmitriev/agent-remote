import { afterEach, describe, expect, it, vi } from 'vitest';
import { mkdir, mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AgentProvider, CommandActionType, CommandStatus, SessionStatus, type Session } from '@protocol';
import { ProjectSessions } from '@daemon/sessions/projects/project-sessions.js';
import { sendFirstPrompt } from '@daemon/sessions/projects/first-prompt.js';

const roots: string[] = [];

afterEach(async () => {
  vi.useRealTimers();

  for (const root of roots.splice(0)) {
    await rm(root, { recursive: true, force: true });
  }
});

async function project() {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'projects-')));

  roots.push(root);
  await mkdir(join(root, 'alpha'));

  return root;
}

describe('ProjectSessions with a title and a first prompt', () => {
  it('names the new session and hands over its first prompt', async () => {
    const root = await project();
    const rename = vi.fn(async () => true);
    const prompt = vi.fn();
    const create = vi.fn(async () => 'new-session');
    const projects = new ProjectSessions({ root, monitor: { setProjects: vi.fn() }, create, rename, prompt });

    await projects.refresh();

    const id = await projects.create({
      provider: AgentProvider.Claude,
      cwd: join(root, 'alpha'),
      title: 'DEMO-1: Synthetic',
      prompt: 'DEMO-1',
    });

    expect(id).toBe('new-session');

    expect(create).toHaveBeenCalledWith({
      type: CommandActionType.CreateSession,
      provider: AgentProvider.Claude,
      cwd: join(root, 'alpha'),
    });

    expect(rename).toHaveBeenCalledOnce();
    expect(rename).toHaveBeenCalledWith('new-session', 'DEMO-1: Synthetic');
    expect(prompt).toHaveBeenCalledOnce();
    expect(prompt).toHaveBeenCalledWith('new-session', 'DEMO-1');
  });

  it('still answers the id and hands over the prompt when the rename fails', async () => {
    const root = await project();
    const prompt = vi.fn();
    const rename = vi.fn(async () => Promise.reject(new Error('synthetic')));

    const projects = new ProjectSessions({
      root,
      monitor: { setProjects: vi.fn() },
      create: async () => 'new-session',
      rename,
      prompt,
    });

    await projects.refresh();

    expect(
      await projects.create({
        provider: AgentProvider.Codex,
        cwd: join(root, 'alpha'),
        title: 'T',
        prompt: 'P',
      }),
    ).toBe('new-session');

    expect(prompt).toHaveBeenCalledWith('new-session', 'P');
  });

  it('neither renames nor prompts without a title or a prompt', async () => {
    const root = await project();
    const rename = vi.fn(async () => true);
    const prompt = vi.fn();

    const projects = new ProjectSessions({
      root,
      monitor: { setProjects: vi.fn() },
      create: async () => 's',
      rename,
      prompt,
    });

    await projects.refresh();
    await projects.create({ provider: AgentProvider.Claude, cwd: join(root, 'alpha') });

    expect(rename).not.toHaveBeenCalled();
    expect(prompt).not.toHaveBeenCalled();
  });
});

describe('sendFirstPrompt', () => {
  const session = (status: Session['status']) =>
    ({ id: 's', generation: 'g', status, target: { kind: 'claude-code-cli' } }) as unknown as Session;

  it('waits until the session is idle, then sends the prompt once', async () => {
    vi.useFakeTimers();

    let current = session(SessionStatus.Unknown);

    const dispatch = vi.fn(async (_command: unknown) => ({
      commandId: 'c',
      status: CommandStatus.Dispatched,
    }));

    const sent = sendFirstPrompt({ session: () => current, dispatch }, 's', 'DEMO-1', {
      every: 100,
      within: 1000,
    });

    await vi.advanceTimersByTimeAsync(300);
    expect(dispatch).not.toHaveBeenCalled();

    current = session(SessionStatus.Idle);
    await vi.advanceTimersByTimeAsync(100);
    await sent;

    expect(dispatch).toHaveBeenCalledOnce();

    expect(dispatch.mock.calls[0]![0]).toMatchObject({
      version: 1,
      sessionId: 's',
      generation: 'g',
      target: { kind: 'claude-code-cli' },
      action: { type: CommandActionType.Prompt, text: 'DEMO-1' },
    });
  });

  it('gives up without sending when the session never becomes idle', async () => {
    vi.useFakeTimers();

    const dispatch = vi.fn();

    const sent = sendFirstPrompt({ session: () => session(SessionStatus.Running), dispatch }, 's', 'X', {
      every: 100,
      within: 500,
    });

    await vi.advanceTimersByTimeAsync(600);

    expect(await sent).toBe(false);
    expect(dispatch).not.toHaveBeenCalled();
  });
});
