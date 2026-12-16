import { Controller, HttpCode, Inject, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ErrorCode, HttpStatus } from '@protocol';
import type { Request, Response } from 'express';
import { Limiter, RateLimitKey, type Principal } from '../auth/security.js';
import { CurrentPrincipal } from '../http/auth/current-principal.js';
import { PrincipalGuard } from '../http/auth/principal.guard.js';
import { Fault } from '../http/errors/fault.js';
import { rawBodyParser } from '../http/pipeline/body-parsers.js';
import { MAX_VOICE_BYTES, VOICE_TYPES, WhisperTranscriber } from './whisper-transcriber.js';

/** Recordings per user per rate window. */
const TRANSCRIPTIONS_PER_WINDOW = 20;
const BODY_TOO_LARGE = 'entity.too.large';
const parse = rawBodyParser(MAX_VOICE_BYTES);

/** Speech to text for the Mini App's voice input; the recording is read, sent to whisper and dropped. */
@Controller('transcriptions')
@UseGuards(PrincipalGuard)
export class TranscriptionController {
  constructor(
    @Inject(WhisperTranscriber) private readonly whisper: WhisperTranscriber,
    @Inject(Limiter) private readonly limiter: Limiter,
  ) {}

  @Post()
  @HttpCode(HttpStatus.Ok)
  async transcribe(
    @CurrentPrincipal() p: Principal,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const type = (req.headers['content-type'] ?? '').split(';')[0]!.trim();

    if (!VOICE_TYPES.some((voice) => voice === type)) {
      throw new Fault(ErrorCode.INVALID_REQUEST);
    }

    this.limiter.take(RateLimitKey.Transcription + p.userId, TRANSCRIPTIONS_PER_WINDOW);

    if (Number(req.headers['content-length']) > MAX_VOICE_BYTES) {
      throw new Fault(ErrorCode.VOICE_TOO_LARGE);
    }

    await new Promise<void>((resolve, reject) =>
      parse(req, res, (error?: unknown) => {
        const tooLarge = Boolean(
          error && typeof error === 'object' && 'type' in error && error.type === BODY_TOO_LARGE,
        );

        if (error) {
          reject(new Fault(tooLarge ? ErrorCode.VOICE_TOO_LARGE : ErrorCode.INVALID_REQUEST));
        } else {
          resolve();
        }
      }),
    );

    return { text: await this.whisper.transcribe(req.body as Buffer, type) };
  }
}
