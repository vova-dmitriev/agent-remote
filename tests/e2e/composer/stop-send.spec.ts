import { expect } from '@playwright/test';
import { COMMAND_IDS } from '@/features/send-command/config/test-ids.js';
import { SESSION_CARD_IDS } from '@/entities/session/config/test-ids.js';
import { test, delivered, deviceFixture } from '../support/relay/relay-fixture.js';
import { sessionSnapshot } from '../support/fixtures/session-fixtures.js';
import { identity } from '../support/relay/identity.js';
import { byTestId } from '../support/ui/testid.js';

test('Stop takes the place of Send while the agent works, unless the owner types in the prompt', async ({ page }) => {
  const { sockets, deviceId } = deviceFixture();
  const snapshot = sessionSnapshot(deviceId);

  snapshot.sessions[0]!.status = 'running';
  sockets[0]!.send(JSON.stringify({ type: 'snapshot', snapshot, connectors: [] }));
  await identity(page, '801', 'en');
  await page.goto('/');
  await byTestId(page, SESSION_CARD_IDS.root, { 'session-id': 'terminal-session' }).click();

  const composer = page.getByTestId(COMMAND_IDS.root);
  const prompt = page.getByTestId(COMMAND_IDS.prompt);
  const stop = composer.getByTestId(COMMAND_IDS.panic);
  const send = composer.getByTestId(COMMAND_IDS.send);

  await expect(stop).toBeEnabled();
  await expect(send).toHaveCount(0);

  // Focused but empty keeps Stop; typing brings Send back.
  await prompt.focus();
  await expect(stop).toBeVisible();
  await prompt.fill('Synthetic follow-up');
  await expect(send).toBeEnabled();
  await expect(stop).toHaveCount(0);

  // Leaving the prompt with its draft shows Stop again.
  await prompt.blur();
  await expect(stop).toBeVisible();

  // Sending keeps the prompt focused, and the emptied prompt shows Stop.
  await prompt.focus();
  await send.click();
  await expect(prompt).toBeFocused();
  await expect(prompt).toHaveValue('');
  await expect(stop).toBeVisible();

  await stop.click();
  await expect.poll(() => delivered.some((command) => command.action?.type === 'interrupt')).toBe(true);
});
