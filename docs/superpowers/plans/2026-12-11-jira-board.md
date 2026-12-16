# Jira Board Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Tasks tab in the Telegram Mini App shows the Jira sprint board (Mine / All open), opens a ticket with its chats, attachments and comments, opens a chat, and starts a new chat for a ticket in a chosen project with a chosen agent.

**Architecture:** The Mac companion holds the Jira credentials and talks to Jira; the relay forwards one owner-checked request kind (`JiraRequest` / `JiraResult` frames, same shape as `RulesRequest`/`RulesResult`); the Mini App calls one relay endpoint through an optional `jira` access on its client, so hosts without it hide the tab. Ticket ↔ chat links are computed on the companion from session titles starting with `KEY:`.

**Tech Stack:** TypeScript, zod (`packages/protocol`), Node `fetch` (daemon), NestJS (relay), React + TanStack Query + Tailwind v4 (Mini App), Vitest, Playwright, Storybook.

**Spec:** `docs/superpowers/specs/2026-12-11-jira-board-design.md`

## Global Constraints

- Jira password, Basic Auth credentials and Jira session cookie never leave the companion: not in frames, relay DB, logs, browser, stories or Git.
- Jira URL, credentials file path and board id come only from the companion's environment: `REMOTE_JIRA_URL`, `REMOTE_JIRA_AUTH_FILE`, `REMOTE_JIRA_BOARD`. No defaults in code (the company host and the owner's paths stay out of the repo). Jira is "configured" when all three are set.
- Credentials file shape (ai-automation `auth_vvt.json`): `{ "basic_auth": { "username", "password" }, "form_auth": { "username", "password" } }`. Read it, never copy it.
- Jira API: `GET /rest/agile/1.0/board/{board}/configuration`, `GET /rest/agile/1.0/board/{board}/sprint?state=active`, `GET /rest/agile/1.0/sprint/{id}/issue`, `GET /rest/api/2/issue/{key}?fields=…`, `GET /rest/api/2/myself`, `POST /rest/auth/1/session` (form login; reply `{ session: { name, value } }` → `Cookie: name=value`). Basic Auth header on every request.
- Ticket key pattern `^[A-Z][A-Z0-9]+-\d+$`; a session belongs to `KEY` when its title starts with `KEY + ":"` exactly.
- New wire vocabulary in `as const` objects in `packages/protocol/src/jira/values.ts` (AGENTS.md); new feature level `RelayProtocolFeature.Jira = 19`, `RELAY_PROTOCOL.Current = 19`.
- Mini App rules from `apps/mini-app/AGENTS.md`: FSD layers, ≤200 lines per file, ≤6 non-index files per slice, static `data-testid` from `config/test-ids.ts`, ru + en strings in `shared/lib/i18n/dictionaries`, stories with synthetic fixtures only, no assertions in stories.
- Tasks tab only in the Telegram Mini App host; extension and desktop clients do not implement `jira`.
- Run tests with Node 22 (`/Users/vladimir/.nvm/versions/node/v22.12.0/bin` first in PATH); `better-sqlite3` is built for it.

## Review Focus

1. Credentials file missing, unreadable or malformed → snapshot `jira: false`, request answers `JIRA_NOT_CONFIGURED`; the tab says so, no crash or retry loop. (Task 2, Task 4)
2. Jira cookie expires mid-use (Jira 401 after login) → exactly one re-login and retry; a second 401 → `JIRA_AUTH_FAILED`. (Task 2)
3. Key collisions: `ETC-15` must not claim `ETC-1540: …`; `ETC-1540 fix` (no colon) and `etc-1540:` are not links. (Task 3)
4. Mac offline or old daemon when the tab opens → `DEVICE_OFFLINE` / `CAPABILITY_UNAVAILABLE` shown as a message with retry, not an endless spinner. (Task 6, Task 8)
5. No active sprint, or attachment over the inline cap → empty state / "too large, open in Jira" row instead of an error. (Task 3, Task 8)

---

### Task 1: Protocol — Jira vocabulary, schemas, frames, feature level

**Files:**
- Create: `packages/protocol/src/jira/values.ts`, `packages/protocol/src/jira/schemas.ts`, `packages/protocol/src/jira/frames.ts`
- Modify: `packages/protocol/src/connection/values.ts` (FrameType), `packages/protocol/src/connection/protocol-version.ts`, `packages/protocol/src/session/schemas.ts` (frame unions at `deviceFrameSchema`/`serverFrameSchema`, `snapshotSchema`, `projectSessionSchema`), `packages/protocol/src/errors/error-codes.ts`, `packages/protocol/src/index.ts`
- Test: `tests/protocol/jira/jira-frames.test.ts`

**Interfaces:**
- Produces:
  - `JiraRequestKind = { Board: 'board', Issue: 'issue', Attachment: 'attachment' } as const`
  - `jiraRequestSchema` = discriminated union on `kind`: `{ kind: 'board' }`, `{ kind: 'issue', key }`, `{ kind: 'attachment', key, attachmentId }` (`key` matches the key pattern, `attachmentId` `/^\d{1,20}$/`)
  - `jiraLinkedSessionSchema = { sessionId, title, status: SessionStatus, provider: AgentProvider, project: string | null, lastMessageAt: number | null }`
  - `jiraIssueSummarySchema = { key, summary, status, column, assignee: string | null, mine: boolean, timeSpent: number | null, estimate: number | null, sessions: JiraLinkedSession[] }` (seconds)
  - `jiraBoardSchema = { sprints: string[], columns: string[], issues: JiraIssueSummary[], url: string }` (`url` = Jira base URL for "open in Jira")
  - `jiraIssueSchema = jiraIssueSummary & { attachments: { id, filename, size, mimeType }[], comments: { author, created: number, body }[] }`
  - `jiraAttachmentSchema = { filename, mimeType, data: string /* base64 */ }`; `JIRA_ATTACHMENT_INLINE_BYTES = 360 * 1024`
  - `jiraReplySchema` = `{ kind: 'board', board }` | `{ kind: 'issue', issue }` | `{ kind: 'attachment', attachment }`
  - Frames `FrameType.JiraRequest = 'jira_request'` `{ type, requestId: uuid, request }`, `FrameType.JiraResult = 'jira_result'` `{ type, requestId, reply: { ok: true, jira: JiraReply } | { ok: false, code: ErrorCode } }`
  - `ErrorCode.JIRA_NOT_CONFIGURED`, `JIRA_AUTH_FAILED`, `JIRA_UNAVAILABLE`, `JIRA_ATTACHMENT_TOO_LARGE`
  - `snapshotSchema.jira?: boolean`; `projectSessionSchema.title?: string (1..512)`, `projectSessionSchema.prompt?: string (1..4096)`
  - `RelayProtocolFeature.Jira = 19` (doc comment: Jira frames, snapshot `jira`, project session `title`/`prompt`), `RELAY_PROTOCOL.Current = 19`

- [ ] **Step 1: Write failing tests** in `tests/protocol/jira/jira-frames.test.ts`: a board result frame round-trips through `deviceFrameSchema`; a request frame through `serverFrameSchema`; `jiraRequestSchema` rejects key `etc-1` and `ETC-1 ` and attachment id `1a`; a snapshot with `jira: true` parses; `projectSessionSchema` accepts `{ provider, cwd, title: 'ETC-1540: Schedule change', prompt: 'ETC-1540' }`; `RelayProtocolFeature.Jira === 19 && RELAY_PROTOCOL.Current === 19`.
- [ ] **Step 2:** `npx vitest run tests/protocol/jira` → FAIL (modules missing).
- [ ] **Step 3:** Implement the schemas and register the frames in both unions, following `packages/protocol/src/skills/frames.ts`.
- [ ] **Step 4:** `npx vitest run tests/protocol && npm run typecheck` → PASS. Fix existing tests that pin `RELAY_PROTOCOL.Current`.
- [ ] **Step 5:** Commit `feat(protocol): Jira board frames and the project session's title and prompt`.

### Task 2: Companion — Jira client and configuration

**Files:**
- Create: `apps/daemon/src/jira/client.ts`, `apps/daemon/src/jira/credentials.ts`
- Modify: `apps/daemon/src/config.ts`
- Test: `tests/daemon/jira/jira-client.test.ts`

**Interfaces:**
- Consumes: `ErrorCode.JIRA_*` (Task 1), `CodedError` from `@protocol`
- Produces:
  - `jiraSettings(): { url: string; authFile: string; board: number } | undefined` in `config.ts` (reads the three env vars; `undefined` unless all set and board is a positive integer)
  - `readJiraCredentials(path: string): Promise<JiraCredentials>` — throws `CodedError(JIRA_NOT_CONFIGURED)` on missing/unreadable/malformed file
  - `class JiraClient { constructor(settings, credentials: () => Promise<JiraCredentials>, fetchImpl = fetch); get<T>(path: string, query?: Record<string,string>): Promise<T>; bytes(url: string, limit: number): Promise<Buffer>; myself(): Promise<{ name: string }> }`

- [ ] **Step 1: Write failing tests** against a local `node:http` fake Jira: every request carries `Authorization: Basic …` of `basic_auth`; first `get` logs in once with `form_auth` and sends the returned cookie; a 401 after login triggers one re-login and the retry succeeds; two 401s in a row → `JIRA_AUTH_FAILED`; network refusal → `JIRA_UNAVAILABLE`; malformed credentials file → `JIRA_NOT_CONFIGURED`; `bytes` over the limit → `JIRA_ATTACHMENT_TOO_LARGE` without reading the whole body; `jiraSettings()` is `undefined` when any env var is missing.
- [ ] **Step 2:** `npx vitest run tests/daemon/jira/jira-client.test.ts` → FAIL.
- [ ] **Step 3:** Implement. Cookie in memory only; credentials re-read on each login (file edits apply without restart); no logging of headers or bodies.
- [ ] **Step 4:** Tests → PASS.
- [ ] **Step 5:** Commit `feat(daemon): a Jira client that keeps the credentials on the Mac`.

### Task 3: Companion — board, issue, attachment and chat links

**Files:**
- Create: `apps/daemon/src/jira/service.ts`, `apps/daemon/src/jira/links.ts`, `apps/daemon/src/jira/mapping.ts`
- Test: `tests/daemon/jira/jira-service.test.ts`, `tests/daemon/jira/jira-links.test.ts`

**Interfaces:**
- Consumes: `JiraClient` (Task 2), `Monitor.sessionPage(provider, cursor)` (existing, `apps/daemon/src/monitor/monitor.ts`), protocol schemas (Task 1)
- Produces:
  - `ticketKeyOf(title: string | undefined): string | undefined` in `links.ts`
  - `linkSessions(sessions: Session[]): Map<string, JiraLinkedSession[]>` (newest `lastMessageAt` first; `project` = basename of `cwd`)
  - `class JiraService { constructor(client: JiraClient, board: number, url: string, sessions: () => Session[]); handle(request: JiraRequest): Promise<JiraReply> }`
  - `allSessions(monitor): Session[]` — walks `sessionPage('all', cursor)` until `nextCursor` is null, capped at 2000 sessions (`// ponytail:` comment naming the cap)

- [ ] **Step 1: Write failing tests.** Links: `ETC-1540: Schedule change` → `ETC-1540`; `ETC-15: x` does not link to `ETC-1540`; `ETC-1540 fix`, `etc-1540: x`, `Overview: /recall` → undefined. Service with a stub client: board merges two active sprints, drops issues whose status maps to no column, drops subtasks (`fields.issuetype.subtask`), excludes the last column's issues, marks `mine` by `myself().name === assignee.name`, keeps column order from configuration, returns `sprints: []` and `issues: []` with no active sprint; issue maps attachments and comments (newest first, body plain text); attachment returns base64 under `JIRA_ATTACHMENT_INLINE_BYTES` and passes the too-large error through.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement; request only the fields used (`summary,status,assignee,timespent,timeoriginalestimate,issuetype,attachment,comment`).
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(daemon): the sprint board with each ticket's chats`.

### Task 4: Companion — route requests, advertise Jira, wire it up

**Files:**
- Modify: `apps/daemon/src/runtime/relay-frame-router.ts` (deps gets `jira?: Pick<JiraService, 'handle'>`; branch beside `RulesRequest`), `apps/daemon/src/monitor/monitor.ts` (snapshot `jira` flag, setter like `setProjects`), `apps/daemon/src/main.ts` (build `JiraService` when `jiraSettings()` is defined), relay-client protocol version announcement if it is not derived from `RELAY_PROTOCOL.Current`
- Create: `docs/jira-board.md` (setup: the three env vars in the lane's `.env`, what the tab shows)
- Test: `tests/daemon/runtime/daemon-relay-frame-router.test.ts` (extend), `tests/daemon/monitor/daemon.test.ts` (snapshot flag)

**Interfaces:**
- Consumes: `JiraService.handle` (Task 3)
- Produces: device answers `JiraRequest` with `JiraResult`; snapshot `jira: true` only when settings exist and the credentials file reads.

- [ ] **Step 1: Failing tests:** router answers a board request with `{ ok: true, jira }`; without the dep → `{ ok: false, code: CAPABILITY_UNAVAILABLE }`; a service error → its code; snapshot carries `jira: true` when set, omits it otherwise.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement and wire.
- [ ] **Step 4:** Run `npx vitest run tests/daemon` → PASS.
- [ ] **Step 5:** Commit `feat(daemon): answer the relay's Jira requests`.

### Task 5: Companion — project session with title and first prompt

**Files:**
- Modify: `apps/daemon/src/sessions/projects/project-sessions.ts`
- Test: `tests/daemon/sessions/project-sessions.test.ts`

**Interfaces:**
- Consumes: `projectSessionSchema.title/prompt` (Task 1); the daemon's existing session rename port (`SessionNames`) and command dispatcher
- Produces: after the new session runs, the device renames it in its agent to `title` and delivers `prompt` as the first prompt, through the same paths the relay's `SessionRename` frame and a prompt command use.

- [ ] **Step 1: Failing tests:** creating with `title` renames the new session once; with `prompt` dispatches exactly one prompt command to it; without them behaviour is unchanged; a rename failure does not block the prompt and the create still answers the session id.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(daemon): a project session can start with a title and a first prompt`.

### Task 6: Relay — owner-checked Jira endpoint

**Files:**
- Modify: `apps/server/src/sessions/device-requests.ts` (`jira(connection, request): Promise<JiraReply>`; `DeviceResult` union gains `JiraResult`), `apps/server/src/realtime/device-socket.ts` (route `JiraResult` to `DeviceRequests`), `apps/server/src/devices/devices.controller.ts` (`@Post(':id/jira')`, `@HttpCode(200)`, `liveDevice(p, id, RelayProtocolFeature.Jira)`), `apps/server/src/http/...` error-status map for the new codes
- Test: `tests/server/devices/device-jira.test.ts`

**Interfaces:**
- Consumes: Task 1 schemas
- Produces: `POST /devices/:id/jira` body `JiraRequest` → `JiraReply`. Status codes: `JIRA_NOT_CONFIGURED` 409, `JIRA_AUTH_FAILED` 502, `JIRA_UNAVAILABLE` 502, `JIRA_ATTACHMENT_TOO_LARGE` 413, offline 503 as today.

- [ ] **Step 1: Failing tests:** another owner's device → 404; offline → `DEVICE_OFFLINE`; protocol 18 device → `CAPABILITY_UNAVAILABLE`; a fake device's `JiraResult` is returned; its error code maps to the status above; 15 s timeout → `REQUEST_TIMEOUT`; request body is never logged.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement following `rules`.
- [ ] **Step 4:** `npx vitest run tests/server` → PASS.
- [ ] **Step 5:** Commit `feat(server): forward Jira board requests to the owner's Mac`.

### Task 7: Mini App — client access and ticket entity

**Files:**
- Modify: `apps/mini-app/src/shared/api/application-client.ts` (`jira?: (deviceId: string) => JiraAccess`), `apps/mini-app/src/app/api/transport/relay-operations.ts`
- Create: `apps/mini-app/src/entities/ticket/` — `index.ts`, `model/use-ticket-board.ts`, `model/use-ticket.ts`, `lib/ticket-view.ts`, `config/test-ids.ts`, `ui/ticket-row.tsx` (+ story)
- Test: `apps/mini-app/tests/ticket-view.test.ts`

**Interfaces:**
- Produces:
  - `interface JiraAccess { board(): Promise<JiraBoard>; issue(key: string): Promise<JiraIssue>; attachment(key: string, id: string): Promise<JiraAttachment> }`
  - `useTicketBoard(access: JiraAccess | undefined, enabled: boolean)` and `useTicket(access, key)` — TanStack queries, keys `['jira', deviceId, 'board']` / `[… 'issue', key]`, no retry on `JIRA_*` and `DEVICE_OFFLINE`
  - `boardSections(board: JiraBoard, scope: TicketScope): { column: string; issues: JiraIssueSummary[] }[]` with `TicketScope = { Mine: 'mine', Open: 'open' } as const`; empty sections dropped; plus counts per scope
  - `formatHours(seconds: number | null): string` (`13.5h`, `—`)
  - `TicketRow` renders key, summary, status pill, logged / estimate, chat count or "no chat"

- [ ] **Step 1: Failing unit tests** for `boardSections` (order, scope filter, empty columns hidden, counts) and `formatHours`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement; `TicketRow` story with synthetic tickets (`DEMO-1…`), ru/en strings.
- [ ] **Step 4:** `npx vitest run apps/mini-app/tests/ticket-view.test.ts && npm run lint:fsd && npm run typecheck` → PASS.
- [ ] **Step 5:** Commit `feat(mini-app): ticket entity and the client's Jira access`.

### Task 8: Mini App — Tasks tab, board and ticket card

**Files:**
- Create: `apps/mini-app/src/widgets/ticket-board/` — `index.ts`, `ui/ticket-board.tsx`, `ui/ticket-card.tsx`, `ui/ticket-chats.tsx`, `ui/ticket-files.tsx`, `config/test-ids.ts` (+ stories)
- Modify: `apps/mini-app/src/app/home-view.tsx` (Sessions / Tasks segmented switch above the page, shown only when `client.jira` exists and the snapshot has `jira` defined; Tasks renders `TicketBoard`), i18n dictionaries (ru, en)

**Interfaces:**
- Consumes: Task 7 hooks and `TicketRow`; `model.selection.select(session)` to open a chat (session looked up by id in the snapshot, else opened through the existing `openCreatedSession(sessionId)` path)
- Produces: `TicketBoard({ access, sessionsOpen, onOpenSession(sessionId), startWork: ReactNode-factory })`

- [ ] **Step 1:** Stories with MSW-free synthetic data: board (Mine/Open, three columns), empty sprint, not configured, offline error, ticket card with two chats, attachments (one too large), comments with "more".
- [ ] **Step 2:** Implement: snapshot `jira: false` → "Jira is not configured on this Mac" message; errors show the mapped message and a Retry button; pull-to-refresh refetches; ticket card as a sheet; attachment tap downloads via `attachment()` and opens a blob URL, too-large rows link to `${url}/browse/${key}`; key opens Jira through the host's external-link helper.
- [ ] **Step 3:** `npm run check:frontend:source && npm run test-storybook` → PASS.
- [ ] **Step 4:** Commit `feat(mini-app): the Tasks tab with the sprint board and ticket card`.

### Task 9: Mini App — Start work

**Files:**
- Create: `apps/mini-app/src/features/start-ticket-work/` — `index.ts`, `model/use-start-ticket-work.ts`, `ui/start-ticket-work.tsx` (+ story), `config/test-ids.ts`
- Modify: `apps/mini-app/src/app/model/session-creation-props.ts` (export a `startTicketWork(application, ticket, cwd, provider)` built on `startInProject` that passes `title: \`${key}: ${summary}\`` (summary cut to 60 chars) and `prompt: key`), `apps/mini-app/src/app/home-view.tsx`

**Interfaces:**
- Consumes: `snapshot.projects`, `AgentProvider`, `createProjectSession` (now with `title`/`prompt`), `openCreatedSession`
- Produces: `StartTicketWork({ ticket, projects, onStart(cwd, provider): Promise<void> })`

- [ ] **Step 1:** Story: projects list, Claude selected, starting state, error state.
- [ ] **Step 2:** Implement with `useProjectStart` (no double press; error code shown); prompt field shows the key read-only.
- [ ] **Step 3:** `npm run check:frontend:source` → PASS.
- [ ] **Step 4:** Commit `feat(mini-app): start work on a ticket in a chosen project and agent`.

### Task 10: End-to-end

**Files:**
- Create: `tests/e2e/tasks/ticket-board.spec.ts`

- [ ] **Step 1:** With `deviceFixture()`, send a snapshot with `jira: true`, a session titled `DEMO-2: Fix sync` and `projects`; answer `JiraRequest` frames with synthetic board/issue replies. Assert: Tasks tab visible; Mine shows only mine with counts; tapping `DEMO-2` opens the card listing the chat; tapping the chat opens the session page; Start work on `DEMO-3` sends a `SessionCreate` frame carrying `title: 'DEMO-3: …'` and `prompt: 'DEMO-3'`; snapshot `jira: false` shows the not-configured message; a snapshot without `jira` (an older companion) hides the Tasks tab; a 503 from the endpoint shows the offline message with Retry.
- [ ] **Step 2:** `E2E_SHARDS=2 npm run test:e2e -- tests/e2e/tasks` → PASS (after a failing first run before Task 8/9 code if executed in order).
- [ ] **Step 3:** Full gate: `npm run check:frontend` and `npm run validate` → PASS.
- [ ] **Step 4:** Commit `test(e2e): the Tasks tab, ticket card and Start work`.
- [ ] **Step 5:** Personal lane: add `REMOTE_JIRA_URL`, `REMOTE_JIRA_AUTH_FILE`, `REMOTE_JIRA_BOARD=588` to the lane's `.env` (never committed), deploy per the lane routine, open the Tasks tab on the phone.
