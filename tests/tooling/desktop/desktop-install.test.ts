import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { installDesktopApp } from '../../../scripts/desktop/app/install.mjs';

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

it.skipIf(process.platform !== 'darwin')(
  'replaces the installed app with the fresh build, leaving no stale files',
  async () => {
    const root = await mkdtemp(join(tmpdir(), 'desktop-install-'));

    roots.push(root);
    const source = join(root, 'out/Agent Remote.app');
    const target = join(root, 'Applications/Agent Remote.app');

    await mkdir(join(source, 'Contents'), { recursive: true });
    await writeFile(join(source, 'Contents/version'), 'new');
    await mkdir(join(target, 'Contents'), { recursive: true });
    await writeFile(join(target, 'Contents/version'), 'old');
    await writeFile(join(target, 'Contents/stale'), 'old');

    await installDesktopApp(source, target);

    expect(await readFile(join(target, 'Contents/version'), 'utf8')).toBe('new');
    expect(await readdir(join(target, 'Contents'))).toEqual(['version']);
    expect(await readdir(join(root, 'Applications'))).toEqual(['Agent Remote.app']);
  },
);
