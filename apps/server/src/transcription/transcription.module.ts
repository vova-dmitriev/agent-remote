import { Module } from '@nestjs/common';
import { RELAY_CONFIG, type RelayConfig } from '../app/relay-config.js';
import { TranscriptionController } from './transcription.controller.js';
import { WhisperTranscriber } from './whisper-transcriber.js';

/** The route the relay's JSON parser skips: it reads the recording itself. */
export const TRANSCRIPTION_ROUTE = 'transcriptions';

@Module({
  controllers: [TranscriptionController],
  providers: [
    {
      provide: WhisperTranscriber,
      inject: [RELAY_CONFIG],
      useFactory: (config: RelayConfig) => new WhisperTranscriber(config.whisperUrl, config.whisperFetch),
    },
  ],
})
export class TranscriptionModule {}
