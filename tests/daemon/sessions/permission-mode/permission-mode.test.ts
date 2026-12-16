import { expect, it, vi } from 'vitest';
import { ErrorCode, PermissionMode, SessionStatus, TerminalKey, type Session } from '@protocol';
import { MAX_MODE_PRESSES, SessionPermissionModeSwitch } from '@daemon/sessions/permission-mode/switch.js';
import { screenPermissionMode } from '@daemon/sessions/permission-mode/screen.js';

const FOOTER = {
  [PermissionMode.Default]: '  ⏸ manual mode on',
  [PermissionMode.AcceptEdits]: '  ⏵⏵ accept edits on (shift+tab to cycle)',
  [PermissionMode.Plan]: '  ⏸ plan mode on (shift+tab to cycle)',
  [PermissionMode.Auto]: '  ⏵⏵ auto mode on (shift+tab to cycle) · ← for agents',
} as const;

const screen = (mode: keyof typeof FOOTER) => `❯ \n  [Opus 5.5] 📁 synthetic\n${FOOTER[mode]}`;

const session = {
  id: 's-claude',
  target: { kind: 'claude-code-cli' },
  status: SessionStatus.Idle,
  capabilities: { prompt: true },
} as unknown as Session;

function switcher(screens: string[], sessions: Session[] = [session]) {
  const terminalInput = vi.fn(async () => ({}));
  const setPermissionMode = vi.fn();
  const readScreen = vi.fn(async () => (screens.length > 1 ? screens.shift()! : screens[0]!));

  const service = new SessionPermissionModeSwitch({
    monitor: {
      session: (id: string) => sessions.find((item) => item.id === id),
      binding: (id: string) => ({ id }),
      setPermissionMode,
    } as never,
    adapters: { resolve: () => ({ terminalInput, readScreen }) } as never,
    wait: async () => {},
  });

  return { service, terminalInput, setPermissionMode };
}

it('reads the mode from the footer, not from the conversation above it', () => {
  expect(screenPermissionMode(screen(PermissionMode.Auto))).toBe(PermissionMode.Auto);
  expect(screenPermissionMode(screen(PermissionMode.Default))).toBe(PermissionMode.Default);

  expect(screenPermissionMode(`The agent said: plan mode on\n${FOOTER[PermissionMode.AcceptEdits]}`)).toBe(
    PermissionMode.AcceptEdits,
  );

  expect(screenPermissionMode('no footer here')).toBeUndefined();
});

it('presses Shift+Tab until the footer shows the mode', async () => {
  const f = switcher([
    screen(PermissionMode.Auto),
    screen(PermissionMode.Default),
    screen(PermissionMode.AcceptEdits),
  ]);

  await expect(f.service.switch('s-claude', PermissionMode.AcceptEdits)).resolves.toBe(
    PermissionMode.AcceptEdits,
  );

  expect(f.terminalInput).toHaveBeenCalledTimes(2);
  expect(f.terminalInput).toHaveBeenCalledWith({ id: 's-claude' }, { key: TerminalKey.ShiftTab });
  expect(f.setPermissionMode).toHaveBeenCalledWith('s-claude', PermissionMode.AcceptEdits);
});

it('presses nothing when the session is already in the mode', async () => {
  const f = switcher([screen(PermissionMode.Plan)]);

  await f.service.switch('s-claude', PermissionMode.Plan);
  expect(f.terminalInput).not.toHaveBeenCalled();
});

it('gives up on a mode outside the cycle and goes back round to the mode it started in', async () => {
  const cycle = [
    PermissionMode.Auto,
    PermissionMode.Default,
    PermissionMode.AcceptEdits,
    PermissionMode.Plan,
  ] as const;

  const f = switcher(
    Array.from({ length: MAX_MODE_PRESSES + 1 }, (_, index) => screen(cycle[index % cycle.length]!)),
  );

  await expect(f.service.switch('s-claude', PermissionMode.Bypass)).rejects.toMatchObject({
    code: ErrorCode.PERMISSION_MODE_UNAVAILABLE,
  });

  expect(f.terminalInput).toHaveBeenCalledTimes(cycle.length);
  expect(f.setPermissionMode).toHaveBeenLastCalledWith('s-claude', PermissionMode.Auto);
});

it('presses nothing on a screen whose footer shows no mode', async () => {
  const f = switcher(['❯ \n  [Opus 5.5] 📁 synthetic\n  custom status line']);

  await expect(f.service.switch('s-claude', PermissionMode.Plan)).rejects.toMatchObject({
    code: ErrorCode.CAPABILITY_UNAVAILABLE,
  });

  expect(f.terminalInput).not.toHaveBeenCalled();
});

it('refuses a session that takes no input or has ended', async () => {
  const ended = { ...session, id: 's-ended', status: SessionStatus.Ended } as Session;
  const f = switcher([screen(PermissionMode.Auto)], [ended]);

  await expect(f.service.switch('s-ended', PermissionMode.Plan)).rejects.toMatchObject({
    code: ErrorCode.CAPABILITY_UNAVAILABLE,
  });

  await expect(f.service.switch('missing', PermissionMode.Plan)).rejects.toMatchObject({
    code: ErrorCode.NOT_FOUND,
  });
});
