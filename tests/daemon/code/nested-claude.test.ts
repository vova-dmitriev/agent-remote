import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { Monitor } from '@daemon/monitor/monitor.js';
import { LocalStore } from '@daemon/monitor/store.js';
import { AdapterRegistry, SourceAdapter } from '@daemon/adapters/registry.js';
import { PermissionBroker } from '@daemon/commands/permission-broker.js';
import { headlessClaude } from '@daemon/code/headless-claude.js';
import { noCapabilities } from '@protocol';

const pane = {
  kind: 'cmux',
  deviceId: 'device',
  connectorId: 'wrapper',
  windowId: '00000000-0000-4000-8000-000000000001',
  workspaceId: '00000000-0000-4000-8000-000000000002',
  surfaceId: '00000000-0000-4000-8000-000000000003',
} as const;

it('keeps a terminal session writable when a nested claude -p run in it ends', () => {
  const store = new LocalStore(':memory:', 'device');
  const adapters = new AdapterRegistry('device');

  const capabilities = {
    ...noCapabilities,
    observe: true,
    history: true,
    prompt: true,
    interrupt: true,
    permission: true,
  };

  adapters.register(
    new SourceAdapter({
      connectorId: 'wrapper',
      kind: 'cmux',
      transport: 'cmux',
      sourceVersion: 'test',
      capabilities,
      state: 'ready',
      reason: null,
    }),
  );

  const monitor = new Monitor({ deviceId: 'device', store, adapters, permissions: new PermissionBroker() });

  const hook = (event: string, id: string) =>
    monitor.ingestHook({ hook_event_name: event, session_id: id }, 'wrapper', pane);

  try {
    hook('SessionStart', 'terminal-conversation');
    hook('UserPromptSubmit', 'terminal-conversation');
    expect(hook('SessionEnd', 'nested-print-run')).toEqual([]);

    const [session] = monitor.snapshot().sessions;

    expect(session).toMatchObject({ claudeSessionId: 'terminal-conversation', status: 'running' });
    expect(session?.capabilities).toMatchObject({ prompt: true, interrupt: true, permission: true });

    hook('SessionEnd', 'terminal-conversation');

    expect(monitor.snapshot().sessions[0]).toMatchObject({
      status: 'ended',
      capabilities: { prompt: false },
    });
  } finally {
    store.close();
  }
});

it('reads a headless Claude process from its own session record', async () => {
  const config = mkdtempSync(join(tmpdir(), 'claude-config-'));

  mkdirSync(join(config, 'sessions'));

  writeFileSync(
    join(config, 'sessions', '101.json'),
    JSON.stringify({ pid: 101, kind: 'interactive', entrypoint: 'sdk-cli' }),
  );

  writeFileSync(
    join(config, 'sessions', '102.json'),
    JSON.stringify({ pid: 102, kind: 'interactive', entrypoint: 'cli' }),
  );

  writeFileSync(join(config, 'sessions', '103.json'), '{not json');

  try {
    expect(await headlessClaude(101, config)).toBe(true);
    expect(await headlessClaude(102, config)).toBe(false);
    expect(await headlessClaude(103, config)).toBe(false);
    expect(await headlessClaude(104, config)).toBe(false);
  } finally {
    rmSync(config, { recursive: true, force: true });
  }
});
