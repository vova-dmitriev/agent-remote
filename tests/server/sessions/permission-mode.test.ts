import {
  ErrorCode,
  FrameType,
  HttpStatus,
  PermissionMode,
  RELAY_PROTOCOL,
  RelayProtocolFeature,
} from '@protocol';
import { expect, it } from 'vitest';
import { attachmentRelayFixture } from '../../helpers/relay/attachment-relay.js';

it("asks the owner's live device to switch the permission mode and returns its answer", async () => {
  const f = await attachmentRelayFixture();

  const choose = async (token: string, body: unknown) => {
    const response = await fetch(`${f.origin}/sessions/${encodeURIComponent(f.session.id)}/permission-mode`, {
      method: 'PUT',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });

    return { status: response.status, body: await response.json() };
  };

  const current = { mode: PermissionMode.Plan, generation: f.session.generation };

  try {
    const old = f.connect('/ws/device', f.deviceToken, {
      protocolVersion: RelayProtocolFeature.SessionControls - 1,
    });

    await old.next(FrameType.Authenticated);
    expect((await choose(f.token, current)).body).toEqual({ code: ErrorCode.CAPABILITY_UNAVAILABLE });
    old.socket.terminate();

    const device = f.connect('/ws/device', f.deviceToken, { protocolVersion: RELAY_PROTOCOL.Current });

    await device.next(FrameType.Authenticated);
    expect((await choose(f.otherToken, current)).body).toEqual({ code: ErrorCode.NOT_FOUND });
    expect((await choose(f.token, { ...current, mode: 'yolo' })).status).toBe(HttpStatus.BadRequest);

    const taken = choose(f.token, current);
    const request = await device.next(FrameType.SessionPermissionMode);

    expect(request).toEqual({
      type: FrameType.SessionPermissionMode,
      requestId: expect.any(String),
      sessionId: f.session.id,
      mode: PermissionMode.Plan,
    });

    device.send({
      type: FrameType.SessionPermissionModeResult,
      requestId: request.requestId,
      reply: { ok: true, mode: PermissionMode.Plan },
    });

    expect(await taken).toEqual({ status: HttpStatus.Ok, body: { mode: PermissionMode.Plan } });

    const refused = choose(f.token, { ...current, mode: PermissionMode.Bypass });
    const second = await device.next(FrameType.SessionPermissionMode);

    device.send({
      type: FrameType.SessionPermissionModeResult,
      requestId: second.requestId,
      reply: { ok: false, code: ErrorCode.PERMISSION_MODE_UNAVAILABLE },
    });

    expect(await refused).toEqual({
      status: HttpStatus.Conflict,
      body: { code: ErrorCode.PERMISSION_MODE_UNAVAILABLE },
    });
  } finally {
    await f.close();
  }
});
