import { mkdir, open, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import Sqlite from 'better-sqlite3';
import type { CodexThreadFile } from './auto-continue.js';

/** A weekly limit resets within a week of its stop; older threads are not waiting on one. */
const LOOKBACK_MS = 8 * 24 * 3_600_000;
/** The stopped turn and the agent's last steps before it fit well inside this much of a rollout's end. */
const TAIL_BYTES = 256 * 1024;
/** A subagent thread's `source` is JSON naming its spawn. */
const SUBAGENT_SOURCE = '%"subagent"%';

/**
 * Unarchived Codex threads updated since `since` (and within a week), newest first, from Codex's state database.
 * Subagents are left out: one goes on when its parent does.
 */
export async function recentCodexThreads(
  home: string,
  since: number,
  now = Date.now(),
): Promise<CodexThreadFile[]> {
  const newest = (await readdir(home).catch(() => []))
    .filter((name) => /^state_\d+\.sqlite$/.test(name))
    .sort((a, b) => Number(b.match(/\d+/)![0]) - Number(a.match(/\d+/)![0]))[0];

  if (!newest) {
    return [];
  }

  const db = new Sqlite(join(home, newest), { readonly: true, fileMustExist: true });

  try {
    return db
      .prepare(
        'SELECT id, rollout_path AS rolloutPath FROM threads WHERE archived=0 AND source NOT LIKE ? AND updated_at_ms>=? ORDER BY updated_at_ms DESC LIMIT 100',
      )
      .all(SUBAGENT_SOURCE, Math.max(since, now - LOOKBACK_MS)) as CodexThreadFile[];
  } finally {
    db.close();
  }
}

/** The last lines of a rollout; the first may be cut and fails to parse, which its reader allows. */
export async function readRolloutTail(path: string): Promise<string[]> {
  const file = await open(path, 'r');

  try {
    const { size } = await file.stat();
    const start = Math.max(0, size - TAIL_BYTES);
    const buffer = Buffer.alloc(size - start);

    await file.read(buffer, 0, buffer.length, start);

    return buffer.toString('utf8').split('\n');
  } finally {
    await file.close();
  }
}

/** When auto-continue first ran on this machine, recorded on that first run. */
export async function autoContinueSince(path: string, now = Date.now()): Promise<number> {
  const raw = await readFile(path, 'utf8').catch(() => '');
  let saved = NaN;

  try {
    saved = Number((JSON.parse(raw) as { since?: unknown }).since);
  } catch {} // ignore: no record yet, or a torn one; this run starts a new one.

  if (Number.isFinite(saved) && saved > 0) {
    return saved;
  }

  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify({ since: now }), { mode: 0o600 });

  return now;
}
