import { PermissionMode } from '@protocol';

/**
 * The words Claude Code's footer shows for each mode (Claude Code 2.1.322, measured 2026-11-11; the bypass line was
 * not observed and follows the others).
 */
const FOOTER_TEXT: ReadonlyArray<readonly [string, PermissionMode]> = [
  ['manual mode on', PermissionMode.Default],
  ['accept edits on', PermissionMode.AcceptEdits],
  ['plan mode on', PermissionMode.Plan],
  ['auto mode on', PermissionMode.Auto],
  ['bypass permissions on', PermissionMode.Bypass],
];

/** The footer is at the bottom; earlier lines may quote these words. */
const FOOTER_LINES = 3;

/** The permission mode a Claude Code screen shows in its footer, if it shows one. */
export function screenPermissionMode(screen: string): PermissionMode | undefined {
  const footer = screen.trimEnd().split('\n').slice(-FOOTER_LINES).reverse();

  for (const line of footer) {
    const found = FOOTER_TEXT.find(([text]) => line.includes(text));

    if (found) {
      return found[1];
    }
  }

  return undefined;
}
