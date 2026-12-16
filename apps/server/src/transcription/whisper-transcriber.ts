import { ErrorCode } from '@protocol';
import { Fault } from '../http/errors/fault.js';

/** The longest recording the relay takes: about ten minutes of Opus at the browsers' default bitrate. */
export const MAX_VOICE_BYTES = 5 * 1024 * 1024;
/** How long whisper may take before the relay gives up on it. */
const WHISPER_TIMEOUT_MS = 60_000;

/** The containers the Mini App records in: WebM/Opus (Chrome, Android) and MP4/AAC (Safari, iOS). */
export const VOICE_TYPES = ['audio/webm', 'audio/mp4', 'audio/ogg'] as const;

/** Turns a recording into text with a whisper.cpp server (`whisper-server --convert`); keeps nothing. */
export class WhisperTranscriber {
  constructor(
    private readonly url: string | undefined,
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  async transcribe(audio: Buffer, contentType: string): Promise<string> {
    if (!this.url) {
      throw new Fault(ErrorCode.TRANSCRIPTION_UNAVAILABLE);
    }

    const form = new FormData();

    form.append('file', new Blob([new Uint8Array(audio)], { type: contentType }), 'voice');
    form.append('response_format', 'json');

    const response = await this.fetcher(this.url + '/inference', {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(WHISPER_TIMEOUT_MS),
    }).catch(() => {
      throw new Fault(ErrorCode.TRANSCRIPTION_UNAVAILABLE);
    });

    const body = (await response.json().catch(() => null)) as { text?: unknown } | null; // ignore: a body that is not JSON is reported below as TRANSCRIPTION_FAILED

    if (!response.ok || typeof body?.text !== 'string') {
      throw new Fault(ErrorCode.TRANSCRIPTION_FAILED);
    }

    return body.text.trim();
  }
}
