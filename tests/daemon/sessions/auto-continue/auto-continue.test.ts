import { expect, it, vi } from 'vitest';
import { SessionStatus, type Session } from '@protocol';
import { CodexAutoContinue } from '@daemon/sessions/auto-continue/auto-continue.js';
import { AUTO_CONTINUE_TEXT } from '@daemon/sessions/auto-continue/prompt-copy.js';

const FAILED_AT = Date.UTC(2026, 10, 11, 17, 30);
const RESETS_AT = new Date(2026, 10, 12, 0, 36).getTime();

const rollout = [
  JSON.stringify({
    timestamp: new Date(FAILED_AT - 60_000).toISOString(),
    type: 'response_item',
    payload: { type: 'custom_tool_call' },
  }),
  JSON.stringify({
    timestamp: new Date(FAILED_AT).toISOString(),
    type: 'event_msg',
    payload: {
      type: 'task_complete',
      turn_id: 'turn-1',
      error: {
        message: 'You’ve hit your usage limit. … try again at Nov 12th, 2026 12:36 AM.',
        codex_error_info: 'usage_limit_exceeded',
      },
    },
  }),
];

const session = (patch: Partial<Session> = {}) =>
  ({
    id: 'codex-1',
    target: { kind: 'codex-desktop', threadId: 'thread-1' },
    status: SessionStatus.Idle,
    capabilities: { prompt: true },
    ...patch,
  }) as unknown as Session;

function service(options: { now: number; since?: number; sessions?: Session[] }) {
  const sendPrompt = vi.fn(async () => ({}));
  const sessions = options.sessions ?? [session()];

  const continuer = new CodexAutoContinue({
    monitor: {
      find: (match: (item: Session) => boolean) => sessions.find(match),
      binding: (id: string) => ({ id }) as never,
    },
    adapters: { resolve: () => ({ sendPrompt }) },
    threads: async () => [{ id: 'thread-1', rolloutPath: '/rollout-1.jsonl' }],
    readTail: async () => rollout,
    since: async () => options.since ?? FAILED_AT - 3_600_000,
    now: () => options.now,
  });

  return { continuer, sendPrompt };
}

it('writes "продолжай" to the stopped thread once the limit resets, and only once', async () => {
  const { continuer, sendPrompt } = service({ now: RESETS_AT + 61_000 });

  await continuer.tick();
  await continuer.tick();

  expect(sendPrompt).toHaveBeenCalledOnce();
  expect(sendPrompt).toHaveBeenCalledWith({ id: 'codex-1' }, AUTO_CONTINUE_TEXT);
});

it('waits for the reset plus a minute', async () => {
  const { continuer, sendPrompt } = service({ now: RESETS_AT + 30_000 });

  await continuer.tick();

  expect(sendPrompt).not.toHaveBeenCalled();
});

it('leaves stops from before the feature first ran', async () => {
  const { continuer, sendPrompt } = service({ now: RESETS_AT + 61_000, since: FAILED_AT + 1 });

  await continuer.tick();

  expect(sendPrompt).not.toHaveBeenCalled();
});

it('waits while the thread is not open in Codex Desktop or not idle, then writes', async () => {
  const sessions: Session[] = [];
  const { continuer, sendPrompt } = service({ now: RESETS_AT + 61_000, sessions });

  await continuer.tick();
  sessions.push(session({ status: SessionStatus.Running }));
  await continuer.tick();
  expect(sendPrompt).not.toHaveBeenCalled();

  sessions[0] = session();
  await continuer.tick();
  expect(sendPrompt).toHaveBeenCalledOnce();
});

it('tries again on the next tick when the write fails', async () => {
  const { continuer, sendPrompt } = service({ now: RESETS_AT + 61_000 });

  sendPrompt.mockRejectedValueOnce(new Error('SESSION_NOT_IDLE'));

  await continuer.tick();
  await continuer.tick();

  expect(sendPrompt).toHaveBeenCalledTimes(2);
});
