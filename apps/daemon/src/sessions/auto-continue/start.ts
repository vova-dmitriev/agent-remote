import { join } from 'node:path';
import { logDebug } from '../../diagnostics/log.js';
import { CodexAutoContinue } from './auto-continue.js';
import { autoContinueSince, readRolloutTail, recentCodexThreads } from './codex-files.js';

/** Off with `REMOTE_CODEX_AUTO_CONTINUE=0`. */
export const AUTO_CONTINUE_VARIABLE = 'REMOTE_CODEX_AUTO_CONTINUE';
const CHECK_MS = 60_000;

type Options = Pick<ConstructorParameters<typeof CodexAutoContinue>[0], 'monitor' | 'adapters'> & {
  codexHome: string;
  stateDirectory: string;
};

/** Checks Codex threads for a usage-limit stop once a minute; returns what stops the checks. */
export function startCodexAutoContinue(options: Options): () => void {
  const sincePath = join(options.stateDirectory, 'codex-auto-continue.json');

  const continuer = new CodexAutoContinue({
    monitor: options.monitor,
    adapters: options.adapters,
    threads: (since) => recentCodexThreads(options.codexHome, since),
    readTail: readRolloutTail,
    since: () => autoContinueSince(sincePath),
  });

  let checking = false;

  const check = () => {
    if (checking) {
      return;
    }

    checking = true;

    void continuer
      .tick()
      .catch((error: unknown) => logDebug('sessions/auto-continue', error))
      .finally(() => {
        checking = false;
      });
  };

  check();
  const timer = setInterval(check, CHECK_MS);

  return () => clearInterval(timer);
}
