import { expect, it, vi } from 'vitest';
import { CodedError, ErrorCode, FrameType, JiraRequestKind, type ServerFrame } from '@protocol';
import { RelayFrameRouter } from '@daemon/runtime/relay-frame-router.js';
import { localFixture } from '../../helpers/local/local-runtime.js';

const board = { sprints: [], columns: [], issues: [], url: 'https://jira.test' };

const frame = (requestId: string) =>
  ({
    type: FrameType.JiraRequest,
    requestId,
    request: { kind: JiraRequestKind.Board },
  }) as unknown as ServerFrame;

it('answers the relay’s Jira requests with the board or the refusal’s code', async () => {
  const relay = { send: vi.fn((_frame: unknown) => true) };

  const handle = vi
    .fn()
    .mockResolvedValueOnce({ kind: JiraRequestKind.Board, board })
    .mockRejectedValueOnce(new CodedError(ErrorCode.JIRA_AUTH_FAILED));

  const router = new RelayFrameRouter({ relay, jira: { handle } } as never);

  await router.route(frame('r1'));
  await router.route(frame('r2'));

  expect(handle).toHaveBeenCalledWith({ kind: JiraRequestKind.Board });

  expect(relay.send.mock.calls.map(([sent]) => sent)).toEqual([
    {
      type: FrameType.JiraResult,
      requestId: 'r1',
      reply: { ok: true, jira: { kind: JiraRequestKind.Board, board } },
    },
    { type: FrameType.JiraResult, requestId: 'r2', reply: { ok: false, code: ErrorCode.JIRA_AUTH_FAILED } },
  ]);
});

it('answers CAPABILITY_UNAVAILABLE when this Mac has no Jira', async () => {
  const relay = { send: vi.fn((_frame: unknown) => true) };

  await new RelayFrameRouter({ relay } as never).route(frame('r1'));

  expect(relay.send).toHaveBeenCalledWith({
    type: FrameType.JiraResult,
    requestId: 'r1',
    reply: { ok: false, code: ErrorCode.CAPABILITY_UNAVAILABLE },
  });
});

it('says on the snapshot whether this Mac reads a Jira board', async () => {
  const f = localFixture();

  try {
    expect(f.monitor.snapshot().jira).toBeUndefined();
    f.monitor.setJira(false);
    expect(f.monitor.snapshot().jira).toBe(false);
    f.monitor.setJira(true);
    expect(f.monitor.snapshot().jira).toBe(true);
  } finally {
    await f.close();
  }
});
