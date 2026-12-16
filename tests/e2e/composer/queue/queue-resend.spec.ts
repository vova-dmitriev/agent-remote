import { expect } from '@playwright/test';
import { CommandActionType, SessionStatus } from '@protocol';
import { COMMAND_IDS } from '@/features/send-command/config/test-ids.js';
import { SESSION_CARD_IDS } from '@/entities/session/config/test-ids.js';
import { test, delivered } from '../../support/relay/relay-fixture.js';
import { identity } from '../../support/relay/identity.js';
import { byTestId } from '../../support/ui/testid.js';
import { publishSnapshot } from '../../product/device.js';

test('sends a prompt queued before the session restarted again, for the session as it runs now', async ({
  page,
}) => {
  await publishSnapshot((snapshot) => {
    snapshot.sessions[0]!.status = SessionStatus.Running;
  });

  await identity(page, '801', 'en');
  await page.goto('/');
  await byTestId(page, SESSION_CARD_IDS.root, { 'session-id': 'terminal-session' }).click();
  await page.getByTestId(COMMAND_IDS.prompt).fill('Queued before the restart');
  await page.getByTestId(COMMAND_IDS.prompt).press('Enter');
  await expect(page.getByTestId(COMMAND_IDS.sendQueuedNow)).toBeEnabled();
  await expect(page.getByTestId(COMMAND_IDS.resendQueued)).toHaveCount(0);

  // The daemon restarted: the same session under a new generation.
  await publishSnapshot((snapshot) => {
    snapshot.sessions[0]!.generation = 'after-restart';

    snapshot.permissions = snapshot.permissions.filter(
      (permission) => permission.sessionId !== 'terminal-session',
    );

    snapshot.terminal = null;
  });

  await expect(page.getByTestId(COMMAND_IDS.queuedStatus)).toHaveText('Session changed · not sent yet');
  await expect(page.getByTestId(COMMAND_IDS.sendQueuedNow)).toHaveCount(0);
  await page.getByTestId(COMMAND_IDS.resendQueued).click();
  await expect(page.getByTestId(COMMAND_IDS.queuedItem)).toHaveCount(1);
  await expect(page.getByTestId(COMMAND_IDS.sendQueuedNow)).toBeEnabled();
  await page.getByTestId(COMMAND_IDS.sendQueuedNow).click();
  await expect.poll(() => delivered.length).toBe(1);

  expect(delivered[0]).toMatchObject({
    generation: 'after-restart',
    action: { type: CommandActionType.Prompt, text: 'Queued before the restart' },
  });
});
