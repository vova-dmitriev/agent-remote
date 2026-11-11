export interface RelayConfig {
  databaseUrl: string;
  redisUrl?: string;
  schema?: string;
  botToken: string;
  botUsername?: string;
  publicOrigin: string;
  inputEnabled?: boolean;
  permissionsEnabled?: boolean;
  staticDirectory?: string;
  /** The bearer token of a shared VM's supervisor (REMOTE_OPERATOR_TOKEN); without it the operator endpoint is off. */
  operatorToken?: string;
  /** The whisper.cpp server that transcribes voice input (WHISPER_URL); without it voice input is unavailable. */
  whisperUrl?: string;
  /** How the relay reaches whisper; tests pass a fake. */
  whisperFetch?: typeof fetch;
}

export const RELAY_CONFIG = Symbol('RELAY_CONFIG');

/** Provides `Messaging | undefined` (see `infrastructure/messaging.ts`): undefined when the relay runs without Redis. */
export const MESSAGING = Symbol('MESSAGING');
