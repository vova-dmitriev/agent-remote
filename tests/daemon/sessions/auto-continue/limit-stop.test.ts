import { expect, it } from 'vitest';
import { limitStop, limitResetAt } from '@daemon/sessions/auto-continue/limit-stop.js';
import { AUTO_CONTINUE_TEXT } from '@daemon/sessions/auto-continue/prompt-copy.js';

const LIMIT =
  'You’ve hit your usage limit. Upgrade to Pro (https://chatgpt.com/explore/pro), visit https://chatgpt.com/settings/usage to purchase more credits or try again at';

const at = (minutes: number) => new Date(Date.UTC(2026, 10, 11, 17, 0) + minutes * 60_000).toISOString();

const line = (minutes: number, type: string, payload: Record<string, unknown>) =>
  JSON.stringify({ timestamp: at(minutes), type, payload });

const agent = (minutes: number) => line(minutes, 'response_item', { type: 'custom_tool_call', name: 'exec' });

const started = (minutes: number, turn: string) =>
  line(minutes, 'event_msg', { type: 'task_started', turn_id: turn });

const user = (minutes: number, text: string) =>
  line(minutes, 'response_item', { type: 'message', role: 'user', content: [{ type: 'input_text', text }] });

const failed = (minutes: number, turn: string, when = 'Nov 12th, 2026 12:36 AM.') =>
  line(minutes, 'event_msg', {
    type: 'task_complete',
    turn_id: turn,
    error: { message: `${LIMIT} ${when}`, codex_error_info: 'usage_limit_exceeded' },
  });

it('reads the reset time Codex names, in local time, with or without a date', () => {
  const failedAt = new Date(2026, 10, 11, 21, 29).getTime();

  expect(limitResetAt(`${LIMIT} Nov 12th, 2026 12:36 AM.`, failedAt)).toBe(
    new Date(2026, 10, 12, 0, 36).getTime(),
  );

  expect(limitResetAt(`${LIMIT} 11:59 PM.`, failedAt)).toBe(new Date(2026, 10, 11, 23, 59).getTime());
  // A time already past on the day of the stop is the next day's.
  expect(limitResetAt(`${LIMIT} 6:34 PM.`, failedAt)).toBe(new Date(2026, 10, 12, 18, 34).getTime());
  expect(limitResetAt('something else', failedAt)).toBeNull();
});

it('finds a turn the usage limit stopped while the agent was working', () => {
  const stop = limitStop([started(0, 't1'), agent(10), agent(20), failed(21, 't1')]);

  expect(stop).toEqual({
    turnId: 't1',
    failedAt: Date.parse(at(21)),
    resetsAt: new Date(2026, 10, 12, 0, 36).getTime(),
  });
});

it('ignores a stop when the agent last acted more than 15 minutes before it', () => {
  expect(limitStop([agent(0), started(30, 't2'), user(30, 'ещё вопрос'), failed(30, 't2')])).toBeNull();
  expect(limitStop([agent(15), started(30, 't2'), user(30, 'ещё вопрос'), failed(30, 't2')])).not.toBeNull();
});

it('keeps following a thread whose own "продолжай" met the limit again', () => {
  expect(
    limitStop([
      agent(0),
      failed(1, 't1'),
      started(300, 't2'),
      user(300, AUTO_CONTINUE_TEXT),
      failed(300, 't2'),
    ]),
  ).toMatchObject({ turnId: 't2' });
});

it('leaves a thread that moved on after the stop, or stopped for another reason', () => {
  expect(limitStop([agent(0), failed(1, 't1'), started(5, 't2')])).toBeNull();

  expect(
    limitStop([
      agent(0),
      line(1, 'event_msg', { type: 'task_complete', turn_id: 't1', error: { codex_error_info: 'other' } }),
    ]),
  ).toBeNull();

  expect(limitStop([agent(0), line(1, 'event_msg', { type: 'task_complete', turn_id: 't1' })])).toBeNull();
  expect(limitStop(['not json', agent(0), failed(1, 't1', 'later.')])).toBeNull();
});
