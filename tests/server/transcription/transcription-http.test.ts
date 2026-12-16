import { afterEach, expect, it } from 'vitest';
import { ErrorCode, HttpStatus } from '@protocol';
import { createRelay } from '@server/app/create-relay.js';
import { MAX_VOICE_BYTES } from '@server/transcription/whisper-transcriber.js';
import { databaseFixture } from '../../helpers/relay/database.js';
import { initData, testBotToken } from '../../helpers/relay/telegram.js';

type Fetcher = typeof fetch;

let close: (() => Promise<void>) | undefined;

afterEach(async () => {
  await close?.();
  close = undefined;
});

async function relayWith(whisper: { url?: string; fetch?: Fetcher }) {
  const fixture = await databaseFixture();

  const relay = await createRelay({
    databaseUrl: fixture.url,
    schema: fixture.schema,
    botToken: testBotToken,
    publicOrigin: 'http://localhost',
    ...(whisper.url ? { whisperUrl: whisper.url } : {}),
    ...(whisper.fetch ? { whisperFetch: whisper.fetch } : {}),
  });

  const origin = await relay.listen(0);
  const token = (await relay.auth.login(initData('701'))).token;

  close = async () => {
    await relay.close();
    await fixture.close();
  };

  const send = async (body: Uint8Array, type = 'audio/webm;codecs=opus', bearer = token) => {
    const response = await fetch(origin + '/transcriptions', {
      method: 'POST',
      headers: { authorization: `Bearer ${bearer}`, 'content-type': type },
      body: Buffer.from(body),
    });

    return { status: response.status, body: await response.json() };
  };

  return { send };
}

const audio = new Uint8Array([1, 2, 3]);

const answer =
  (status: number, body: unknown): Fetcher =>
  async () =>
    new Response(JSON.stringify(body), { status });

it('returns what whisper heard and checks who asks and what they send', async () => {
  const seen: string[] = [];

  const f = await relayWith({
    url: 'http://whisper.test',
    fetch: async (input) => {
      seen.push(String(input));

      return new Response(JSON.stringify({ text: ' привет \n' }), { status: HttpStatus.Ok });
    },
  });

  expect(await f.send(audio)).toEqual({ status: HttpStatus.Ok, body: { text: 'привет' } });
  expect(seen).toEqual(['http://whisper.test/inference']);
  expect((await f.send(audio, 'audio/webm', '')).status).toBe(HttpStatus.Unauthorized);
  expect((await f.send(audio, 'text/plain')).body).toEqual({ code: ErrorCode.INVALID_REQUEST });
  expect((await f.send(new Uint8Array(MAX_VOICE_BYTES + 1))).status).toBe(HttpStatus.PayloadTooLarge);
});

it('says recognition is unavailable when whisper is down or not configured', async () => {
  const down = await relayWith({
    url: 'http://whisper.test',
    fetch: async () => {
      throw new TypeError('fetch failed');
    },
  });

  expect(await down.send(audio)).toEqual({
    status: HttpStatus.ServiceUnavailable,
    body: { code: ErrorCode.TRANSCRIPTION_UNAVAILABLE },
  });

  await close?.();

  const unset = await relayWith({});

  expect((await unset.send(audio)).body).toEqual({ code: ErrorCode.TRANSCRIPTION_UNAVAILABLE });
});

it('says recognition failed when whisper answers with an error', async () => {
  const f = await relayWith({
    url: 'http://whisper.test',
    fetch: answer(HttpStatus.InternalServerError, { error: 'boom' }),
  });

  expect(await f.send(audio)).toEqual({
    status: HttpStatus.BadGateway,
    body: { code: ErrorCode.TRANSCRIPTION_FAILED },
  });
});
