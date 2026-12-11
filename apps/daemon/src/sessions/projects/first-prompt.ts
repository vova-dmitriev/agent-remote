import { randomUUID } from 'node:crypto';
import { canDeliverPrompt, type Command, CommandActionType, type Session } from '@protocol';

interface FirstPromptDeps {
  session(id: string): Session | undefined;
  dispatch(command: Command): Promise<unknown>;
}

const COMMAND_TTL_MS = 60_000;

/**
 * Sends a new session its first prompt once it can take one: a session that just started is not idle yet, and the
 * dispatcher refuses a prompt until it is. Resolves whether the prompt went; gives up after `within`.
 */
export async function sendFirstPrompt(
  deps: FirstPromptDeps,
  sessionId: string,
  text: string,
  timing = { every: 500, within: 120_000 },
): Promise<boolean> {
  // ponytail: polls the monitor; a snapshot listener could replace it if many sessions start at once.
  for (let waited = 0; waited <= timing.within; waited += timing.every) {
    const session = deps.session(sessionId);

    if (session && canDeliverPrompt(session.status)) {
      await deps.dispatch({
        version: 1,
        commandId: randomUUID(),
        target: session.target,
        sessionId,
        generation: session.generation,
        action: { type: CommandActionType.Prompt, text },
        expiresAt: Date.now() + COMMAND_TTL_MS,
      });

      return true;
    }

    await new Promise((resolve) => setTimeout(resolve, timing.every));
  }

  return false;
}
