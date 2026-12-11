import { describe, expect, it } from 'vitest';
import {
  deviceFrameSchema,
  FrameType,
  agentModelSchema,
  modelChoiceSchema,
  PermissionMode,
  RELAY_PROTOCOL,
  RelayProtocolFeature,
  serverFrameSchema,
  sessionPermissionModeSchema,
  sessionSchema,
  TerminalKey,
} from '@protocol';
import { sessionSnapshot } from '../../e2e/support/fixtures/session-fixtures.js';

const requestId = '00000000-0000-4000-8000-000000000001';

describe('session controls contract', () => {
  it('carries the reasoning effort on a session', () => {
    const session = sessionSnapshot('device').sessions[0]!;

    expect(sessionSchema.parse({ ...session, effort: 'high' }).effort).toBe('high');
    expect(sessionSchema.safeParse({ ...session, effort: 'extreme' }).success).toBe(false);
  });

  it('accepts a long-context model id and nothing else in brackets', () => {
    expect(modelChoiceSchema.safeParse({ model: 'opus[1m]' }).success).toBe(true);
    expect(agentModelSchema.safeParse({ id: 'opus[1m]', efforts: [] }).success).toBe(true);

    for (const model of ['opus[2m]', 'opus]', '[1m]', 'opus[1m] x']) {
      expect(modelChoiceSchema.safeParse({ model }).success).toBe(false);
    }
  });

  it('accepts only known permission modes', () => {
    expect(sessionPermissionModeSchema.parse({ mode: PermissionMode.Auto, generation: 'g' }).mode).toBe(
      'auto',
    );

    expect(sessionPermissionModeSchema.safeParse({ mode: 'yolo', generation: 'g' }).success).toBe(false);
  });

  it('frames a permission mode switch and its reply', () => {
    expect(
      serverFrameSchema.safeParse({
        type: FrameType.SessionPermissionMode,
        requestId,
        sessionId: 's',
        mode: PermissionMode.Plan,
      }).success,
    ).toBe(true);

    expect(
      deviceFrameSchema.safeParse({
        type: FrameType.SessionPermissionModeResult,
        requestId,
        reply: { ok: true, mode: PermissionMode.Plan },
      }).success,
    ).toBe(true);

    expect(
      deviceFrameSchema.safeParse({
        type: FrameType.SessionPermissionModeResult,
        requestId,
        reply: { ok: false, code: 'PERMISSION_MODE_UNAVAILABLE' },
      }).success,
    ).toBe(true);
  });

  it('gates the new fields behind protocol 18 and adds Shift+Tab', () => {
    expect(RELAY_PROTOCOL.Current).toBeGreaterThanOrEqual(18);
    expect(RelayProtocolFeature.SessionControls).toBe(18);
    expect(TerminalKey.ShiftTab).toBe('shift_tab');
  });
});
