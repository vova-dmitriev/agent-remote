import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Sqlite from 'better-sqlite3';
import { expect, it } from 'vitest';
import {
  autoContinueSince,
  readRolloutTail,
  recentCodexThreads,
} from '@daemon/sessions/auto-continue/codex-files.js';

const NOW = Date.UTC(2026, 10, 11, 18);

it('records when it first ran and keeps that time afterwards', async () => {
  const path = join(await mkdtemp(join(tmpdir(), 'auto-continue-')), 'state', 'codex-auto-continue.json');

  expect(await autoContinueSince(path, NOW)).toBe(NOW);
  expect(await autoContinueSince(path, NOW + 1000)).toBe(NOW);
});

it('lists unarchived threads updated since then and within a week, newest first', async () => {
  const home = await mkdtemp(join(tmpdir(), 'codex-home-'));
  const db = new Sqlite(join(home, 'state_5.sqlite'));

  db.exec(
    'CREATE TABLE threads (id TEXT, rollout_path TEXT, archived INTEGER, updated_at_ms INTEGER, source TEXT)',
  );

  const insert = db.prepare("INSERT INTO threads VALUES (?, ?, ?, ?, 'vscode')");

  insert.run('old', '/old', 0, NOW - 9 * 24 * 3_600_000);
  insert.run('before', '/before', 0, NOW - 3_600_000);
  insert.run('archived', '/archived', 1, NOW);
  insert.run('a', '/a', 0, NOW - 60_000);
  insert.run('b', '/b', 0, NOW);

  // A subagent goes on when its parent does.
  db.prepare('INSERT INTO threads VALUES (?, ?, ?, ?, ?)').run(
    'child',
    '/child',
    0,
    NOW,
    JSON.stringify({ subagent: { thread_spawn: { parent_thread_id: 'b' } } }),
  );

  db.close();

  expect(await recentCodexThreads(home, NOW - 2 * 3_600_000, NOW)).toEqual([
    { id: 'b', rolloutPath: '/b' },
    { id: 'a', rolloutPath: '/a' },
    { id: 'before', rolloutPath: '/before' },
  ]);

  expect(await recentCodexThreads(home, NOW - 30 * 60_000, NOW)).toHaveLength(2);
  expect(await recentCodexThreads(join(home, 'missing'), 0, NOW)).toEqual([]);
});

it('reads the end of a rollout', async () => {
  const path = join(await mkdtemp(join(tmpdir(), 'rollout-')), 'rollout.jsonl');

  await writeFile(path, `${'x'.repeat(300 * 1024)}\n{"a":1}\n{"b":2}\n`);

  const lines = await readRolloutTail(path);

  expect(lines.slice(-3)).toEqual(['{"a":1}', '{"b":2}', '']);
  expect(lines[0]!.length).toBeLessThan(256 * 1024);
});
