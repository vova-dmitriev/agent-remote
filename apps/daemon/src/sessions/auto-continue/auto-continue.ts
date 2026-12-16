import { SessionStatus, type Session, type Target } from '@protocol';
import type { Binding } from '../../domain/ports/binding.js';
import { logDebug } from '../../diagnostics/log.js';
import { limitStop } from './limit-stop.js';
import { AUTO_CONTINUE_TEXT } from './prompt-copy.js';

/** Codex's reset time is to the minute: a minute more keeps the prompt from meeting the limit still in place. */
export const RESET_MARGIN_MS = 60_000;

export type CodexThreadFile = { id: string; rolloutPath: string };

type Dependencies = {
  monitor: {
    find(match: (session: Session) => boolean): Session | undefined;
    binding(id: string): Binding | undefined;
  };
  adapters: { resolve(target: Target): { sendPrompt(binding: Binding, text: string): Promise<unknown> } };
  /** Codex threads updated since the given time, newest first. */
  threads(since: number): Promise<CodexThreadFile[]>;
  /** The last lines of a rollout. */
  readTail(path: string): Promise<string[]>;
  /** When this feature first ran: stops before it are left alone. */
  since(): Promise<number>;
  now?: () => number;
};

/**
 * Writes `AUTO_CONTINUE_TEXT` to a Codex thread that the 5-hour or weekly usage limit stopped mid-work, once the limit resets.
 * The rollout is the queue: the write starts a turn there, so the stop is no longer the rollout's last word.
 */
export class CodexAutoContinue {
  private written = new Set<string>();

  constructor(private deps: Dependencies) {}

  async tick() {
    const now = (this.deps.now ?? Date.now)();
    const since = await this.deps.since();

    for (const thread of await this.deps.threads(since)) {
      try {
        await this.check(thread, since, now);
      } catch (error) {
        logDebug('sessions/auto-continue', error);
      }
    }
  }

  private async check(thread: CodexThreadFile, since: number, now: number) {
    const stop = limitStop(await this.deps.readTail(thread.rolloutPath));

    if (
      !stop ||
      stop.failedAt < since ||
      now < stop.resetsAt + RESET_MARGIN_MS ||
      this.written.has(stop.turnId)
    ) {
      return;
    }

    // A thread Codex Desktop does not have open (or the app closed) waits for it.
    const session = this.deps.monitor.find(
      (candidate) => 'threadId' in candidate.target && candidate.target.threadId === thread.id,
    );

    const binding = session && this.deps.monitor.binding(session.id);

    if (!session || !binding || session.status !== SessionStatus.Idle || !session.capabilities?.prompt) {
      return;
    }

    await this.deps.adapters.resolve(session.target).sendPrompt(binding, AUTO_CONTINUE_TEXT);
    this.written.add(stop.turnId);
  }
}
