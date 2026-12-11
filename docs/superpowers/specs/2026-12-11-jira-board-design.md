# Jira board in the Mini App

## Intent

The owner works on Jira tickets of the EagleTrans board (`ETC-*`) through agent chats, one chat per ticket. Away
from the desk, in the Telegram Mini App, he wants to see the open tickets and the ones assigned to him, open a
ticket, and jump straight into its chat to keep working. When a ticket has no chat yet, he starts one from the
ticket.

## What the owner decided

- **Board as a list grouped by board column** (mockup option A). Columns are sections top to bottom, empty ones
  hidden. A switch at the top: **Mine** (assignee is the signed-in Jira user) and **All open** (every ticket of the
  active sprint that is not in the board's last, done column).
- **Entry point:** a **Tasks** tab next to **Sessions** on the session list screen.
- **Ticket card** (as in the mockup): key (opens the ticket in Jira), summary, status, assignee, logged / estimate,
  the ticket's chats, attachments, comments (newest first, a few shown, "more" expands), and **Start work**.
- **Ticket row:** key, summary, status, logged / estimate, and how many chats the ticket has ("no chat" when none).
- **Tapping a chat** opens that session's screen, as tapping it in the session list does.
- **Start work** (option C): pick the project and the agent (Claude or Codex), then create the session; its first
  message is the ticket key (`ETC-1540`). Start work is offered whether or not the ticket already has chats.
- **The Mac companion talks to Jira; the relay only forwards** (approach 1 below). The Jira password stays on the
  Mac.

## Goals

- From the phone, in two taps: Tasks → ticket → chat.
- A ticket without a chat becomes a running session in a chosen project with a chosen agent in one more step.
- The board reads the same tickets, columns and statuses as Jira's board 588.

## Non-goals

- Editing Jira: no transitions, comments, worklogs, assignment or ticket creation from the app.
- Boards other than the configured one; sprint history; backlog; quick filters per colleague.
- Jira notifications or push updates; the board is fetched on open and on pull-to-refresh.
- A Jira sign-in screen in the app; credentials are configured on the Mac.
- Multi-user VM setup of Jira credentials (each user's companion would need its own file; out of scope now).

## Anti-goals

- The Jira password or session cookie never reaches the relay database, relay logs, the browser, or version control.
- A ticket is never linked to a session it does not name: no guessing from cwd, branch or content.
- The board must not make the Mini App slower to open: nothing Jira-related loads until the Tasks tab is opened.

## Constraints found in the code and in ai-automation

- **Jira** is self-hosted at `https://its.velvetech.com`, REST API v2 and Agile API 1.0. Access needs two layers:
  nginx Basic Auth on every request, then a Jira form login (`POST /rest/auth/1/session`) whose cookie the
  following requests carry. Reference client: `ai-automation/connectors/jira_connector.py`. Credentials live in
  `ai-automation/auth_vvt.json` (`basic_auth.username/password`, `form_auth.username/password`); this design reads
  that file and never copies it. Reachable from the Mac without VPN (unauthenticated request → 401, checked
  2026-12-11).
- **Board:** id 588 (`ai-automation/.claude/skills/weekly-technical-report/sprint_plan_table.py`). Active sprint:
  `GET /rest/agile/1.0/board/588/sprint?state=active`; its issues: `GET /rest/agile/1.0/sprint/{id}/issue`. Column
  order and the statuses in each column: `GET /rest/agile/1.0/board/588/configuration`.
- **Ticket ↔ chat link already exists by convention.** ai-automation's `UserPromptSubmit` hook
  (`.claude/hooks/chat_title.py`) titles every Claude chat `ETC-NNN: <summary>` via a `custom-title` transcript
  record. The companion already reads that record as the session title (`apps/daemon/src/code/transcript/
  transcript-title.ts`). The hook does not run for Codex.
- **Relay → device requests:** `apps/server/src/sessions/device-requests.ts` (`DeviceRequests`) sends a
  `*Request` frame to the live device and awaits its `*Result` frame (15 s timeout, 64 pending). The Jira requests
  follow this pattern with new frame types. Device frames are strict zod schemas in `packages/protocol`; new
  vocabulary goes in a `*values.ts` `as const` object per `AGENTS.md`.
- **Ownership:** every relay path checks that the device belongs to the caller (as `DeviceService.owned` does).
- **Session creation:** `projectSessionSchema` (`provider`, `cwd`, optional `model`, `resume`) creates a session in
  a listed project; it has no first prompt and no title. The first message is sent as a normal prompt command
  after creation. Session titles can be overridden on the relay by `SessionLabels.rename`.
- **Credentials principle:** `docs/accounts-and-keys.md` — the companion owns credentials, the relay stores only
  validated metadata.

## Approaches considered

1. **Companion calls Jira, relay forwards (chosen).** Mini App → relay HTTP → device frame → companion → Jira.
   Password stays on the Mac in the existing file; matches the credentials principle; no sign-in UI. Cost: the
   board is unavailable while the Mac is offline — acceptable, since chats cannot continue without the Mac either.
2. **Relay calls Jira** with per-user credentials encrypted in Postgres. Board works with the Mac offline, but
   stores a third-party password on the server, needs a sign-in screen and encryption, and in the personal setup
   the relay runs on the same Mac anyway. Rejected.
3. **Companion runs ai-automation's Python connector.** Would make Agent Remote depend on another repository and
   its Python environment. Dropped.

## Design

### Companion (daemon)

- A Jira client in a new `apps/daemon/src/jira/` domain: Basic Auth on every request, form login on first use and
  again on a 401 from Jira, cookie kept in memory only.
- Configuration in the companion's config: path of the credentials file (default
  `~/velvetech/eagletransport/ai-automation/auth_vvt.json`) and board id (default 588). Missing file or bad
  credentials → a typed error the app shows ("Jira is not configured on the Mac" / "Jira sign-in failed").
- Three operations, each answered as a result frame:
  - **Board:** active sprint name, the board's columns in order, and the sprint's issues with key, summary,
    status, status's column, assignee (display name + whether it is the signed-in user), time spent, original
    estimate.
  - **Issue:** the board fields plus attachments (id, filename, size, mime type) and comments (author, created,
    body as plain text).
  - **Attachment:** the file's bytes for one attachment id of one issue, with a size cap (builder picks a cap and
    the transport; see below).
- Responses are validated before sending; fields the app does not use are not forwarded.

### Relay

- Owner-checked HTTP endpoints under the device, e.g. `GET /devices/:deviceId/jira/board`,
  `GET /devices/:deviceId/jira/issues/:key`, `GET /devices/:deviceId/jira/issues/:key/attachments/:id`. Each is
  forwarded to the live device; offline device → the existing `DEVICE_OFFLINE` error.
- Nothing Jira-related is stored or logged with its content.

### Mini App

- **Tasks** tab on the session list screen; the board loads when the tab opens; pull-to-refresh refetches.
- **Board:** Mine / All open switch with counts; sections per board column in the board's order (done column
  excluded from both views); rows as decided above. Chat counts come with the board result (call 1 below): a
  session belongs to ticket `KEY` when its title starts with `KEY:` (case-sensitive key, exact number, so `ETC-15`
  never matches `ETC-1540`).
- **Ticket card** as decided; the chats list shows each linked session with its status, agent, project and last
  activity, newest first, and opens it on tap. Attachments open via the relay endpoint. The key opens the ticket in
  Jira in the external browser.
- **Start work:** project list = the projects the app already offers when creating a session; agent = Claude or
  Codex. On confirm: create the session, rename it to `KEY: <summary>` (so Codex chats link too and Claude chats
  link before the hook runs), send `KEY` as the first prompt, and open the session.
- Strings in ru and en; Storybook stories with fixture data only (no real tickets); e2e with a fake device.

## Calls made after the builder check (owner to confirm while reading)

1. **Chat links are complete, matched on the companion.** The app's loaded sessions are only the snapshot plus
   the history pages scrolled so far (`use-session-pages.ts`), so client-side matching would show "no chat" for a
   ticket whose chat is on an unloaded page and invite a duplicate. Matching therefore runs over every session of
   the device, not the loaded pages, and uses the title the app displays: the agent's title, or the relay's label
   when one was set in the app (`SessionLabels`, stored on the relay, not on the Mac). The board and issue results
   carry, per issue, the linked sessions (id, title, status, provider, project, last activity); the app renders
   them and opens a session by id. Where the matching runs (relay over its stored sessions with labels applied, or
   companion plus a relay label overlay) is the builder's choice, as long as both kinds of title count.
2. **Device:** the device the app has selected for sessions answers Jira requests; the personal setup has one Mac.
   No picker. The device's snapshot gets a `jira` capability flag (configured or not), so the Tasks tab can show
   "Jira is not configured on this Mac" without a failed request. Start work offers that device's projects only.
3. **Mini App only.** The Tasks tab appears in the Telegram Mini App. The Chrome extension and desktop hosts hide
   it (their API clients report no Jira support); adding it there is a later request.
4. **Which tickets:** all active sprints of the board merged; issues whose status maps to a board column; subtasks
   excluded (the board shows parent tickets). Mine = assignee is the Jira user the companion signed in as.
5. **Title-only link stays.** ai-automation's hook renames any chat, ticket chats included, to `Overview: /<skill>`
   when `/recall`, `/daily-status` or `/team-overview` is typed (`chat_title.py:12-13`); such a chat drops off its
   ticket. Accepted: overview skills belong in their own chats, and storing links elsewhere would add a second
   source of truth.

## Left to the builder

- Frame and endpoint names, schema shapes, error codes (following `packages/protocol` conventions).
- Attachment transport and size cap (inline bytes in a frame vs the existing attachment upload path).
- How many comments show before "more"; comment body rendering (plain text is enough).
- Caching on the companion (none is required) and request timeouts within the relay's 15 s.
- Exact layout and styling, following `apps/mini-app/AGENTS.md` and the mockups.
