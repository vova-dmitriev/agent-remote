import { randomUUID } from 'node:crypto';
import {
  canDeliverPrompt,
  type Command,
  CommandActionType,
  type CommandResult,
  CommandStatus,
  type Session,
} from '@protocol';
import { logDebug } from '../../diagnostics/log.js';

interface FirstPromptDeps {
  session(id: string): Session | undefined;
  dispatch(command: Command): Promise<CommandResult>;
}

/** Under the dispatcher's 30 s ceiling on how far ahead a command may expire. */
const COMMAND_TTL_MS = 15_000;

/**
 * Sends a new session its first prompt once it takes one: a session that just started is not idle, or not yet bound,
 * and the dispatcher refuses the prompt until it is. Tries again after each refusal; resolves whether the prompt went.
 */
export async function sendFirstPrompt(
  deps: FirstPromptDeps,
  sessionId: string,
  text: string,
  timing = { every: 500, within: 120_000 },
): Promise<boolean> {
  let refused: CommandResult | undefined;

  // ponytail: polls the monitor; a snapshot listener could replace it if many sessions start at once.
  for (let waited = 0; waited <= timing.within; waited += timing.every) {
    const session = deps.session(sessionId);

    if (session && canDeliverPrompt(session.status)) {
      const result = await deps.dispatch({
        version: 1,
        commandId: randomUUID(),
        target: session.target,
        sessionId,
        generation: session.generation,
        action: { type: CommandActionType.Prompt, text },
        expiresAt: Date.now() + COMMAND_TTL_MS,
      });

      if (result.status !== CommandStatus.Rejected) {
        return true;
      }

      refused = result;
    }

    await new Promise((resolve) => setTimeout(resolve, timing.every));
  }

  logDebug('sessions/first-prompt', refused?.code ?? 'session never became idle');

  return false;
}
