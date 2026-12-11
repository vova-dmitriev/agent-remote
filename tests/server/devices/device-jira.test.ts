import {
  ErrorCode,
  FrameType,
  HttpStatus,
  JiraRequestKind,
  RELAY_PROTOCOL,
  RelayProtocolFeature,
} from '@protocol';
import { expect, it } from 'vitest';
import { attachmentRelayFixture } from '../../helpers/relay/attachment-relay.js';

const board = { sprints: ['Sprint 44'], columns: ['To Do', 'Done'], issues: [], url: 'https://jira.test' };

it("asks only the owner's live device that reads Jira, and returns its board or its refusal", async () => {
  const f = await attachmentRelayFixture();

  const send = async (token: string, body: unknown) => {
    const response = await fetch(`${f.origin}/devices/${encodeURIComponent(f.deviceId)}/jira`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });

    return { status: response.status, body: await response.json() };
  };

  const ask = { kind: JiraRequestKind.Board };

  try {
    expect((await send(f.token, ask)).body).toEqual({ code: ErrorCode.DEVICE_OFFLINE });

    const old = f.connect('/ws/device', f.deviceToken, { protocolVersion: RelayProtocolFeature.Jira - 1 });

    await old.next(FrameType.Authenticated);
    expect((await send(f.token, ask)).body).toEqual({ code: ErrorCode.CAPABILITY_UNAVAILABLE });
    old.socket.terminate();

    const device = f.connect('/ws/device', f.deviceToken, { protocolVersion: RELAY_PROTOCOL.Current });

    await device.next(FrameType.Authenticated);
    expect((await send(f.otherToken, ask)).body).toEqual({ code: ErrorCode.NOT_FOUND });

    expect((await send(f.token, { kind: JiraRequestKind.Issue, key: 'demo-1' })).status).toBe(
      HttpStatus.BadRequest,
    );

    const pending = send(f.token, ask);
    const request = await device.next(FrameType.JiraRequest);

    expect(request).toEqual({ type: FrameType.JiraRequest, requestId: expect.any(String), request: ask });

    device.send({
      type: FrameType.JiraResult,
      requestId: request.requestId,
      reply: { ok: true, jira: { kind: JiraRequestKind.Board, board } },
    });

    expect(await pending).toEqual({ status: HttpStatus.Ok, body: { kind: JiraRequestKind.Board, board } });

    const refused = send(f.token, ask);
    const second = await device.next(FrameType.JiraRequest);

    device.send({
      type: FrameType.JiraResult,
      requestId: second.requestId,
      reply: { ok: false, code: ErrorCode.JIRA_NOT_CONFIGURED },
    });

    expect(await refused).toEqual({
      status: HttpStatus.Conflict,
      body: { code: ErrorCode.JIRA_NOT_CONFIGURED },
    });
  } finally {
    await f.close();
  }
});
