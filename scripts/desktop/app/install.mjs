import { execFile } from 'node:child_process';
import { rename, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execute = promisify(execFile);
const repository = fileURLToPath(new URL('../../../', import.meta.url));

/** Swaps in the fresh build whole, so no file from the previous version survives inside the bundle. */
export async function installDesktopApp(source, target) {
  const next = `${target}.installing`;

  await rm(next, { recursive: true, force: true });
  await execute('ditto', [source, next]);
  await rm(target, { recursive: true, force: true });
  await rename(next, target);
}

if (process.argv[1] === fileURLToPath(import.meta.url) && process.platform === 'darwin') {
  const source = resolve(repository, `apps/desktop/out/Agent Remote-darwin-${process.arch}/Agent Remote.app`);
  const target = '/Applications/Agent Remote.app';

  await installDesktopApp(source, target);
  process.stdout.write(`Installed ${target}. Restart Agent Remote to use the new build.\n`);
}
