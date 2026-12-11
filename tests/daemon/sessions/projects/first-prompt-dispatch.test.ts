import { afterEach, expect, it, vi } from 'vitest';
import { CommandStatus, ErrorCode, SessionStatus, type Session } from '@protocol';
import { LocalStore } from '@daemon/monitor/store.js';
import { Monitor } from '@daemon/monitor/monitor.js';
import { Dispatcher } from '@daemon/commands/dispatcher.js';
import { PermissionBroker } from '@daemon/commands/permission-broker.js';
import { AdapterRegistry, SourceAdapter } from '@daemon/adapters/registry.js';
import { sendFirstPrompt } from '@daemon/sessions/projects/first-prompt.js';

const cleanups: (() => void)[] = [];

afterEach(() => {
  vi.useRealTimers();
  cleanups.splice(0).forEach((close) => close());
});

function managedSession() {
  const store = new LocalStore(':memory:', 'device');
  const permissions = new PermissionBroker();
  const adapters = new AdapterRegistry('device');
  const deliveries: unknown[][] = [];

  cleanups.push(
    () => store.close(),
    () => permissions.close(),
  );

  adapters.register(
    new SourceAdapter(
      {
        connectorId: 'managed',
        kind: 'claude-code-cli',
        transport: 'pty',
        sourceVersion: 'synthetic',
        capabilities: {
          observe: true,
          history: true,
          prompt: true,
          interrupt: true,
          permission: true,
          terminalSnapshot: false,
          attachments: { images: 'reference', files: 'reference' },
        },
        state: 'ready',
        reason: null,
      },
      {
        prompt: async (...args) => {
          deliveries.push(args);

          return { status: 'dispatched' };
        },
      },
    ),
  );

  const monitor = new Monitor({ deviceId: 'device', store, adapters, permissions });

  monitor.ingestHook({ hook_event_name: 'SessionStart', session_id: 'native' }, 'managed');
  const session = monitor.session(monitor.snapshot().sessions[0]!.id)!;

  session.status = SessionStatus.Idle;

  const dispatcher = new Dispatcher({
    deviceId: 'device',
    store,
    monitor,
    adapters,
    permissions,
    inputEnabled: true,
    permissionsEnabled: true,
  });

  return { session, monitor, dispatcher, deliveries };
}

it('delivers the first prompt through the real dispatcher, which refuses commands that expire too late', async () => {
  const f = managedSession();

  const sent = await sendFirstPrompt(
    { session: (id) => f.monitor.session(id), dispatch: (command) => f.dispatcher.dispatch(command) },
    f.session.id,
    'DEMO-1',
  );

  expect(sent).toBe(true);
  expect(f.deliveries).toHaveLength(1);
});

it('keeps trying after a refusal until the dispatcher takes the prompt, and gives up only when time runs out', async () => {
  vi.useFakeTimers();

  const idle = {
    id: 's',
    generation: 'g',
    status: SessionStatus.Idle,
    target: { kind: 'claude-code-cli' },
  } as unknown as Session;

  const refused = { commandId: 'c', status: CommandStatus.Rejected, code: ErrorCode.STALE_SESSION };

  const dispatch = vi
    .fn()
    .mockResolvedValueOnce(refused)
    .mockResolvedValueOnce({ commandId: 'c', status: CommandStatus.Dispatched });

  const sent = sendFirstPrompt({ session: () => idle, dispatch }, 's', 'DEMO-1', {
    every: 100,
    within: 1000,
  });

  await vi.advanceTimersByTimeAsync(300);
  expect(await sent).toBe(true);
  expect(dispatch).toHaveBeenCalledTimes(2);

  const never = vi.fn().mockResolvedValue(refused);

  const late = sendFirstPrompt({ session: () => idle, dispatch: never }, 's', 'DEMO-1', {
    every: 100,
    within: 500,
  });

  await vi.advanceTimersByTimeAsync(700);
  expect(await late).toBe(false);
});
