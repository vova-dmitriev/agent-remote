import { AUTO_CONTINUE_TEXT } from './prompt-copy.js';
import {
  CodexErrorInfo,
  CodexEventType,
  CodexResponseMessage,
  CodexRolloutType,
} from '../../domain/codex/codex.js';

/** A stop counts only when the agent acted this close before it: the thread was at work, not picked up again. */
export const ACTIVE_BEFORE_STOP_MS = 15 * 60_000;

export type LimitStop = { turnId: string; failedAt: number; resetsAt: number };

type Row = { time: number; type: unknown; payload: Record<string, unknown> };

function rows(lines: readonly string[]): Row[] {
  return lines.flatMap((line) => {
    try {
      const row = JSON.parse(line) as { timestamp?: unknown; type?: unknown; payload?: unknown };
      const time = typeof row.timestamp === 'string' ? Date.parse(row.timestamp) : NaN;

      return Number.isFinite(time) && row.payload && typeof row.payload === 'object'
        ? [{ time, type: row.type, payload: row.payload as Record<string, unknown> }]
        : [];
    } catch {
      return []; // ignore: a torn or foreign line in the rollout's tail
    }
  });
}

/**
 * The reset time Codex names in its usage-limit error ("try again at Nov 12th, 2026 12:36 AM." or "… at 11:59 PM."),
 * in this machine's local time, as Codex Desktop on it writes it. A bare time already past on the stop's day is the
 * next day's.
 */
export function limitResetAt(message: string, failedAt: number): number | null {
  const named = /try again at (.+?)\.?$/.exec(message.trim())?.[1]?.replace(/(\d)(st|nd|rd|th),/, '$1,');

  if (!named) {
    return null;
  }

  const clock = /^(\d{1,2}):(\d{2}) ([AP]M)$/.exec(named);

  if (!clock) {
    const dated = new Date(named).getTime();

    return Number.isFinite(dated) ? dated : null;
  }

  const day = new Date(failedAt);

  day.setHours((Number(clock[1]) % 12) + (clock[3] === 'PM' ? 12 : 0), Number(clock[2]), 0, 0);

  if (day.getTime() <= failedAt) {
    day.setDate(day.getDate() + 1);
  }

  return day.getTime();
}

const isTurnEvent = (row: Row) =>
  row.type === CodexRolloutType.EventMessage &&
  (row.payload.type === CodexEventType.TaskStarted || row.payload.type === CodexEventType.TaskComplete);

const isAgentActivity = (row: Row) =>
  row.type === CodexRolloutType.ResponseItem &&
  (row.payload.type !== CodexResponseMessage.Type || row.payload.role === CodexResponseMessage.AssistantRole);

const isAutoContinue = (row: Row) =>
  row.type === CodexRolloutType.ResponseItem &&
  row.payload.type === CodexResponseMessage.Type &&
  row.payload.role !== CodexResponseMessage.AssistantRole &&
  Array.isArray(row.payload.content) &&
  row.payload.content.some(
    (part: { text?: unknown }) => typeof part?.text === 'string' && part.text.trim() === AUTO_CONTINUE_TEXT,
  );

/**
 * The usage-limit stop a thread's rollout ends on, when the thread was at work as the limit ran out: the agent acted
 * at most 15 minutes before, or the stopped turn was this feature's own `AUTO_CONTINUE_TEXT`. Anything after the stop means
 * the thread moved on.
 */
export function limitStop(lines: readonly string[]): LimitStop | null {
  const all = rows(lines);
  const last = all.findLastIndex(isTurnEvent);
  const stop = all[last];
  const error = stop?.payload.error as { message?: unknown; codex_error_info?: unknown } | undefined;

  if (
    !stop ||
    stop.payload.type !== CodexEventType.TaskComplete ||
    error?.codex_error_info !== CodexErrorInfo.UsageLimitExceeded ||
    typeof error.message !== 'string' ||
    typeof stop.payload.turn_id !== 'string'
  ) {
    return null;
  }

  const resetsAt = limitResetAt(error.message, stop.time);
  const before = all.slice(0, last);
  const turnStart = before.findLastIndex(isTurnEvent);
  const activity = before.findLast(isAgentActivity);

  const working =
    before.slice(turnStart + 1).some(isAutoContinue) ||
    (activity !== undefined && stop.time - activity.time <= ACTIVE_BEFORE_STOP_MS);

  return resetsAt !== null && working
    ? { turnId: stop.payload.turn_id, failedAt: stop.time, resetsAt }
    : null;
}
