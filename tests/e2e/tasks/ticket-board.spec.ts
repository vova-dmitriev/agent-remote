import { expect, type Page } from '@playwright/test';
import { AgentProvider, ErrorCode, FrameType, HttpStatus, JiraRequestKind, SessionStatus, type AppSnapshot, type JiraIssueSummary } from '@protocol';
import { HOME_IDS } from '@/app/config/test-ids.js';
import { HomeTab } from '@/app/config/values.js';
import { SESSION_CREATE_IDS } from '@/features/create-session/config/test-ids.js';
import { SESSION_PAGE_IDS } from '@/pages/session/config/test-ids.js';
import { SEGMENTED_IDS, TICKET_BOARD_IDS, TICKET_CARD_IDS, TICKET_ROW_IDS } from '@/widgets/ticket-board/config/test-ids.js';
import { TicketScope } from '@/widgets/ticket-board/config/values.js';
import { test, deviceFixture } from '../support/relay/relay-fixture.js';
import { sessionSnapshot } from '../support/fixtures/session-fixtures.js';
import { identity } from '../support/relay/identity.js';
import { byTestId } from '../support/ui/testid.js';

const ticket = (key: string, mine: boolean, column = 'To Do'): JiraIssueSummary => ({
  key,
  summary: `Synthetic ticket ${key}`,
  status: column,
  column,
  assignee: mine ? 'Demo Owner' : 'Demo Teammate',
  mine,
  timeSpent: null,
  estimate: null,
  sessions: [],
});

const linked = {
  ...ticket('DEMO-2', true, 'In Progress'),
  summary: 'Fix sync',
  sessions: [
    {
      sessionId: 'terminal-session',
      title: 'DEMO-2: Fix sync',
      status: SessionStatus.Idle,
      provider: AgentProvider.Claude,
      project: 'project',
      lastMessageAt: 1,
    },
  ],
};

const board = {
  sprints: ['Demo Sprint'],
  columns: ['To Do', 'In Progress', 'Done'],
  issues: [ticket('DEMO-1', true), linked, ticket('DEMO-3', false)],
  url: 'https://jira.example.test',
};

/** The fake companion answers the board and its tickets, and records the sessions it is asked to start. */
function companion(snapshot: AppSnapshot) {
  const { sockets } = deviceFixture();
  const device = sockets[0]!;
  const created: unknown[] = [];

  device.on('message', (raw) => {
    const frame = JSON.parse(String(raw));

    if (frame.type === FrameType.JiraRequest) {
      const request = frame.request as { kind: string; key?: string };
      const issue = board.issues.find((entry) => entry.key === request.key);

      const jira =
        request.kind === JiraRequestKind.Board
          ? { kind: JiraRequestKind.Board, board }
          : { kind: JiraRequestKind.Issue, issue: { ...issue, attachments: [], comments: [] } };

      device.send(JSON.stringify({ type: FrameType.JiraResult, requestId: frame.requestId, reply: { ok: true, jira } }));
    }

    if (frame.type === FrameType.SessionCreate) {
      created.push(frame.session);

      device.send(
        JSON.stringify({ type: FrameType.SessionCreateResult, requestId: frame.requestId, reply: { ok: true, sessionId: 'ticket-session' } }),
      );
    }
  });

  const publish = (next: AppSnapshot) => device.send(JSON.stringify({ type: FrameType.Snapshot, snapshot: next, connectors: [] }));

  publish(snapshot);

  return { created, publish };
}

function jiraSnapshot(jira: boolean | undefined) {
  const { deviceId } = deviceFixture();
  const snapshot = sessionSnapshot(deviceId);

  snapshot.sessions.find((session) => session.id === 'terminal-session')!.title = 'DEMO-2: Fix sync';
  snapshot.projects = ['/synthetic/project'];
  if (jira !== undefined) snapshot.jira = jira;

  return snapshot;
}

async function openTasks(page: Page) {
  await identity(page, '801', 'en');
  await page.goto('/');
  await byTestId(page, SEGMENTED_IDS.option, { value: HomeTab.Tasks }).click();
}

test('lists my tickets, opens a ticket’s chat, and starts work on a ticket without one', async ({ page }) => {
  const { created } = companion(jiraSnapshot(true));

  await openTasks(page);

  await expect(byTestId(page, SEGMENTED_IDS.option, { value: TicketScope.Mine })).toHaveText('Mine · 2');
  await expect(byTestId(page, SEGMENTED_IDS.option, { value: TicketScope.Open })).toHaveText('All open · 3');
  await expect(page.getByTestId(TICKET_ROW_IDS.root)).toHaveCount(2);
  await expect(byTestId(page, TICKET_ROW_IDS.root, { 'ticket-key': 'DEMO-3' })).toHaveCount(0);

  await byTestId(page, TICKET_ROW_IDS.root, { 'ticket-key': 'DEMO-2' }).click();
  // A ticket with a chat continues it; a new chat waits behind its own button.
  await expect(page.getByTestId(SESSION_CREATE_IDS.ticket.submit)).toHaveCount(0);
  await page.getByTestId(TICKET_CARD_IDS.newChat).click();
  await expect(page.getByTestId(SESSION_CREATE_IDS.ticket.submit)).toBeVisible();
  await page.getByTestId(TICKET_CARD_IDS.continue).click();
  await expect(page.getByTestId(SESSION_PAGE_IDS.title)).toHaveText('DEMO-2: Fix sync');

  // Back from a chat opened through Tasks lands on Tasks, in the scope it was left in.
  await page.getByTestId(SESSION_PAGE_IDS.back).click();
  await expect(byTestId(page, SEGMENTED_IDS.option, { value: HomeTab.Tasks })).toHaveAttribute('aria-pressed', 'true');
  await byTestId(page, SEGMENTED_IDS.option, { value: TicketScope.Open }).click();
  await byTestId(page, TICKET_ROW_IDS.root, { 'ticket-key': 'DEMO-2' }).click();
  await byTestId(page, TICKET_CARD_IDS.chat, { 'session-id': 'terminal-session' }).click();
  await expect(page.getByTestId(SESSION_PAGE_IDS.title)).toHaveText('DEMO-2: Fix sync');

  await page.getByTestId(SESSION_PAGE_IDS.back).click();
  await expect(byTestId(page, SEGMENTED_IDS.option, { value: HomeTab.Tasks })).toHaveAttribute('aria-pressed', 'true');
  await expect(byTestId(page, SEGMENTED_IDS.option, { value: TicketScope.Open })).toHaveAttribute('aria-pressed', 'true');
  await byTestId(page, TICKET_ROW_IDS.root, { 'ticket-key': 'DEMO-3' }).click();
  await expect(page.getByTestId(TICKET_CARD_IDS.noChat)).toBeVisible();
  // The pickers open over the card's modal dialog.
  await page.getByTestId(SESSION_CREATE_IDS.ticket.provider.trigger).click();
  await page.getByTestId(SESSION_CREATE_IDS.codex).click();
  await page.getByTestId(SESSION_CREATE_IDS.ticket.project.trigger).click();
  await page.getByTestId(SESSION_CREATE_IDS.projectOption).first().click();
  await page.getByTestId(SESSION_CREATE_IDS.ticket.submit).click();

  await expect
    .poll(() => created)
    .toEqual([{ provider: AgentProvider.Codex, cwd: '/synthetic/project', title: 'DEMO-3: Synthetic ticket DEMO-3', prompt: 'DEMO-3' }]);
});

test('folds a board column and remembers it after a reload', async ({ page }) => {
  companion(jiraSnapshot(true));
  await openTasks(page);

  const toggle = byTestId(page, TICKET_BOARD_IDS.sectionToggle, { column: 'In Progress' });

  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(byTestId(page, TICKET_ROW_IDS.root, { 'ticket-key': 'DEMO-2' })).toHaveCount(0);
  await expect(page.getByTestId(TICKET_ROW_IDS.root)).toHaveCount(1);

  await page.reload();
  await byTestId(page, SEGMENTED_IDS.option, { value: HomeTab.Tasks }).click();
  await expect(byTestId(page, TICKET_BOARD_IDS.sectionToggle, { column: 'In Progress' })).toHaveAttribute('aria-expanded', 'false');
  await byTestId(page, TICKET_BOARD_IDS.sectionToggle, { column: 'In Progress' }).click();
  await expect(byTestId(page, TICKET_ROW_IDS.root, { 'ticket-key': 'DEMO-2' })).toBeVisible();
});

test('says Jira is not configured on the Mac when its credentials do not read', async ({ page }) => {
  companion(jiraSnapshot(false));
  await openTasks(page);

  await expect(page.getByTestId(TICKET_BOARD_IDS.notConfigured)).toBeVisible();
  await expect(page.getByTestId(TICKET_ROW_IDS.root)).toHaveCount(0);
});

test('hides the Tasks tab for a companion that says nothing about Jira', async ({ page }) => {
  companion(jiraSnapshot(undefined));
  await identity(page, '801', 'en');
  await page.goto('/');

  await expect(page.getByTestId(SESSION_CREATE_IDS.toggle)).toBeVisible();
  await expect(page.getByTestId(HOME_IDS.tabs)).toHaveCount(0);
});

test('shows an unreachable Mac as a message with Retry, then the board once it answers', async ({ page }) => {
  companion(jiraSnapshot(true));
  let refuse = true;

  await page.route('**/devices/*/jira', (route) =>
    refuse ? route.fulfill({ status: HttpStatus.Conflict, contentType: 'application/json', body: JSON.stringify({ code: ErrorCode.DEVICE_OFFLINE }) }) : route.continue(),
  );

  await openTasks(page);
  await expect(page.getByTestId(TICKET_BOARD_IDS.failed)).toBeVisible();

  refuse = false;
  await page.getByTestId(TICKET_BOARD_IDS.retry).click();
  await expect(page.getByTestId(TICKET_ROW_IDS.root)).toHaveCount(2);
});
