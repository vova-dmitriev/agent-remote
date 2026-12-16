import { expect, type Page } from '@playwright/test';
import { ErrorCode, HttpStatus } from '@protocol';
import { test } from '../support/relay/relay-fixture.js';
import { identity } from '../support/relay/identity.js';
import { byTestId } from '../support/ui/testid.js';
import { SESSION_CARD_IDS } from '@/entities/session/config/test-ids.js';
import { SESSION_PAGE_IDS } from '@/pages/session/config/test-ids.js';
import { COMMAND_IDS } from '@/features/send-command/config/test-ids.js';

// The relay answers from another origin than the app's.
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };

// Chromium's synthetic microphone, granted without a prompt.
test.use({ launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } });

async function openWithDraft(page: Page, permissionDelayMs = 0) {
  // Keeps every microphone stream the page opens, so a test can see whether they were stopped; the delay stands for a
  // permission prompt the person has not answered yet.
  await page.addInitScript((delay) => {
    const streams: MediaStream[] = [];
    const open = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);

    Object.assign(window, { syntheticStreams: streams });

    navigator.mediaDevices.getUserMedia = async (constraints) => {
      await new Promise((resolve) => setTimeout(resolve, delay));
      const stream = await open(constraints);

      streams.push(stream);

      return stream;
    };
  }, permissionDelayMs);

  await identity(page, '801', 'en');
  await page.goto('/');
  await byTestId(page, SESSION_CARD_IDS.root, { 'session-id': 'terminal-session' }).click();
  await page.getByTestId(COMMAND_IDS.prompt).fill('Draft');
}

test('dictation lands after the draft', async ({ page }) => {
  await page.route('**/transcriptions', (route) => route.fulfill({ headers: cors, json: { text: 'synthetic dictation' } }));
  await openWithDraft(page);

  const voice = page.getByTestId(COMMAND_IDS.voice);

  await voice.click();
  await expect(page.getByTestId(COMMAND_IDS.voiceTimer)).toHaveText('0:01');
  await voice.click();
  await expect(page.getByTestId(COMMAND_IDS.prompt)).toHaveValue('Draft synthetic dictation');
});

test('an unavailable recogniser leaves the draft and says so', async ({ page }) => {
  await page.route('**/transcriptions', (route) =>
    route.fulfill({ status: HttpStatus.ServiceUnavailable, headers: cors, json: { code: ErrorCode.TRANSCRIPTION_UNAVAILABLE } }),
  );

  await openWithDraft(page);

  const voice = page.getByTestId(COMMAND_IDS.voice);

  await voice.click();
  await expect(voice).toHaveAttribute('data-state', 'recording');
  await voice.click();
  await expect(page.getByTestId(COMMAND_IDS.voiceError)).toHaveText('Speech recognition is unavailable right now.');
  await expect(page.getByTestId(COMMAND_IDS.prompt)).toHaveValue('Draft');
});

test('leaving the session while recording stops the microphone', async ({ page }) => {
  await openWithDraft(page);
  await page.getByTestId(COMMAND_IDS.voice).click();
  await expect(page.getByTestId(COMMAND_IDS.voice)).toHaveAttribute('data-state', 'recording');
  await page.getByTestId(SESSION_PAGE_IDS.back).click();

  await expect
    .poll(() =>
      page.evaluate(() =>
        (window as unknown as { syntheticStreams: MediaStream[] }).syntheticStreams
          .flatMap((stream) => stream.getTracks())
          .every((track) => track.readyState === 'ended'),
      ),
    )
    .toBe(true);
});

const liveTracks = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { syntheticStreams: MediaStream[] }).syntheticStreams
      .flatMap((stream) => stream.getTracks())
      .filter((track) => track.readyState === 'live').length,
  );

test('a second tap while the microphone opens opens no second one', async ({ page }) => {
  await openWithDraft(page, 600);

  const voice = page.getByTestId(COMMAND_IDS.voice);

  await voice.click();
  await voice.click({ force: true });
  await expect(voice).toHaveAttribute('data-state', 'recording');
  await page.waitForTimeout(800);
  expect(await liveTracks(page)).toBe(1);
});

test('leaving while the permission prompt is open leaves the microphone off', async ({ page }) => {
  await openWithDraft(page, 800);
  await page.getByTestId(COMMAND_IDS.voice).click();
  await page.getByTestId(SESSION_PAGE_IDS.back).click();
  await page.waitForTimeout(1200);
  expect(await liveTracks(page)).toBe(0);
});
