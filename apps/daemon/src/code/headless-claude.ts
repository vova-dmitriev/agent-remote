import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { ClaudeEntrypoint } from '../domain/claude.js';

/**
 * Whether the Claude process that ran this hook is headless (`claude -p`, the SDK) rather than the terminal's own
 * interactive Claude. A headless run started inside a wrapped session inherits that terminal's environment, so its
 * hooks would otherwise rebind and end the session there. Claude records how each process started in
 * `<config>/sessions/<pid>.json`; the hook is that process's direct child. A missing record (a hook after the run
 * removed it, at SessionEnd) reads as not headless; the monitor ignores a SessionEnd of another Claude session.
 */
export async function headlessClaude(claudePid: number, configDirectory = defaultConfigDirectory()) {
  try {
    const record: unknown = JSON.parse(
      await readFile(join(configDirectory, 'sessions', `${claudePid}.json`), 'utf8'),
    );

    const entrypoint = (record as { entrypoint?: unknown }).entrypoint;

    return typeof entrypoint === 'string' && entrypoint !== ClaudeEntrypoint.Cli;
  } catch {
    return false;
  }
}

const defaultConfigDirectory = () => process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), '.claude');
