import { CodedError, ErrorCode, type PermissionMode, SessionStatus, TerminalKey } from '@protocol';
import { setTimeout as delay } from 'node:timers/promises';
import type { MonitorPort } from '../../domain/ports/monitor.js';
import type { AdapterRegistry, Binding } from '../../adapters/registry.js';
import { screenPermissionMode } from './screen.js';

interface SessionPermissionModeSwitchDeps {
  monitor: MonitorPort;
  adapters: Pick<AdapterRegistry, 'resolve'>;
  /** Waits between looks at the screen; tests pass one that does not. */
  wait?: (ms: number) => Promise<unknown>;
}

/** Shift+Tab cycles four modes; six presses bound a round trip even if a redraw is missed. */
export const MAX_MODE_PRESSES = 6;
/** How long, and how often, to look for the footer to change after a press. */
const REDRAW_WAIT = { TotalMs: 1_000, StepMs: 250 } as const;

type Adapter = ReturnType<AdapterRegistry['resolve']>;

/** Switches a Claude session's permission mode the way a person does: Shift+Tab until the footer shows it. */
export class SessionPermissionModeSwitch {
  constructor(private readonly deps: SessionPermissionModeSwitchDeps) {}

  async switch(sessionId: string, mode: PermissionMode): Promise<PermissionMode> {
    const { monitor, adapters } = this.deps;
    const session = monitor.session(sessionId);
    const binding = monitor.binding(sessionId);

    if (!session || !binding) {
      throw new CodedError(ErrorCode.NOT_FOUND);
    }

    if (
      'threadId' in session.target ||
      !session.capabilities.prompt ||
      ![SessionStatus.Idle, SessionStatus.Running].some((status) => status === session.status)
    ) {
      throw new CodedError(ErrorCode.CAPABILITY_UNAVAILABLE);
    }

    const adapter = adapters.resolve(session.target);
    const start = screenPermissionMode(await adapter.readScreen(binding));

    // A footer this switch cannot read would make every press blind.
    if (!start) {
      throw new CodedError(ErrorCode.CAPABILITY_UNAVAILABLE);
    }

    let seen = start;

    for (let presses = 0; seen !== mode && presses < MAX_MODE_PRESSES; presses += 1) {
      await adapter.terminalInput(binding, { key: TerminalKey.ShiftTab });
      seen = (await this.redrawn(adapter, binding, seen)) ?? seen;

      // Back where it started: the mode is not in the cycle, and the session keeps the mode it had.
      if (seen === start) {
        break;
      }
    }

    monitor.setPermissionMode(sessionId, seen);

    if (seen !== mode) {
      throw new CodedError(ErrorCode.PERMISSION_MODE_UNAVAILABLE);
    }

    return mode;
  }

  /** The mode the footer shows once it changes from `before`; undefined if it did not within the wait. */
  private async redrawn(adapter: Adapter, binding: Binding, before: PermissionMode | undefined) {
    const wait = this.deps.wait ?? delay;

    for (let waited = 0; waited < REDRAW_WAIT.TotalMs; waited += REDRAW_WAIT.StepMs) {
      await wait(REDRAW_WAIT.StepMs);
      const seen = screenPermissionMode(await adapter.readScreen(binding));

      if (seen && seen !== before) {
        return seen;
      }
    }

    return undefined;
  }
}
