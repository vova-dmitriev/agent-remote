import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { I18nextProvider } from "react-i18next"
import { expect, it } from "vitest"
import { IntegrationState, Language, MessageRole, SessionStatus, StatusConfidence, type Session } from "@protocol"
import { createLanguageInstance } from "../src/shared/lib/i18n/index.js"
import { SessionCard } from "../src/entities/session/ui/session-card.js"
import { SESSION_CARD_IDS } from "../src/entities/session/config/test-ids.js"
import { withLastMessageAt } from "../src/entities/session/lib/snapshot-recency.js"
import { SessionStatusTone, ProviderFilterValue } from "../src/entities/session/config/session-values.js"
import { sessionStatusTone } from "../src/entities/session/lib/status-tone.js"
import { sessionFolder, sessionPath } from "../src/entities/session/lib/labels.js"
import { sessionsAwaitingInput, sortByRecency } from "../src/entities/session/lib/selectors.js"
import { mergeSessionPages } from "../src/entities/session/model/pagination/merge-pages.js"
import { filterSessions, matchParts } from "../src/widgets/session-sidebar/lib/sidebar-search.js"
import { groupByProject, PINNED_GROUP } from "../src/entities/session/lib/projects/group-by-project.js"
import { relativeTime } from "../src/shared/lib/time/relative-time.js"
import { sessionSnapshot } from "../../../tests/e2e/support/fixtures/session-fixtures.js"

const NOW = new Date(2026, 9, 19, 15, 0).getTime()
const MINUTE = 60_000
const [terminal, chat, codexCli, codexDesktop] = sessionSnapshot("device").sessions as [Session, Session, Session, Session]

function at(session: Session, minutesAgo: number, extra: Partial<Session> = {}): Session {
  return { ...session, ...extra, lastEventAt: NOW - minutesAgo * MINUTE, lastMessageAt: NOW - minutesAgo * MINUTE }
}

it("maps every status to one tone: running, waiting, idle and unavailable", () => {
  expect(sessionStatusTone({ ...terminal, status: SessionStatus.Running })).toBe(SessionStatusTone.Running)
  expect(sessionStatusTone({ ...terminal, status: SessionStatus.WaitingPermission })).toBe(SessionStatusTone.Attention)
  expect(sessionStatusTone({ ...terminal, status: SessionStatus.WaitingInput })).toBe(SessionStatusTone.Attention)
  expect(sessionStatusTone({ ...terminal, status: SessionStatus.Idle })).toBe(SessionStatusTone.Idle)
  expect(sessionStatusTone({ ...terminal, status: SessionStatus.Ended })).toBe(SessionStatusTone.Unavailable)
  expect(sessionStatusTone({ ...terminal, integrationState: IntegrationState.Disconnected })).toBe(SessionStatusTone.Unavailable)
  expect(sessionStatusTone({ ...terminal, status: SessionStatus.Unknown })).toBe(SessionStatusTone.Unavailable)

  const observeOnly = {
    ...terminal,
    status: SessionStatus.Running,
    integrationState: IntegrationState.NeedsRestart,
    statusConfidence: StatusConfidence.Observed,
  }

  expect(sessionStatusTone(observeOnly)).toBe(SessionStatusTone.Running)
})

it("marks a session with a pending permission or question for attention even when its status lags", () => {
  const snapshot = sessionSnapshot("device")
  const awaiting = sessionsAwaitingInput(snapshot.sessions, snapshot.permissions, snapshot.userInputs)
  const [withPermission] = snapshot.sessions as [Session]

  expect(withPermission.status).toBe(SessionStatus.Idle)
  expect(awaiting.has(withPermission.id)).toBe(true)
  expect(sessionStatusTone(withPermission, awaiting.has(withPermission.id))).toBe(SessionStatusTone.Attention)
  expect(sessionStatusTone({ ...withPermission, status: SessionStatus.Running }, true)).toBe(SessionStatusTone.Attention)
  expect(sessionStatusTone({ ...withPermission, status: SessionStatus.Ended }, true)).toBe(SessionStatusTone.Unavailable)
  expect(awaiting.has(chat.id)).toBe(false)

  const staleGeneration = { ...snapshot, permissions: snapshot.permissions.map((item) => ({ ...item, generation: "old" })) }

  expect(sessionsAwaitingInput(staleGeneration.sessions, staleGeneration.permissions, staleGeneration.userInputs).size).toBe(0)
})

it("renders the shared tone on the session card", () => {
  const html = renderToStaticMarkup(
    createElement(
      I18nextProvider,
      { i18n: createLanguageInstance(Language.En) },
      createElement(SessionCard, { session: { ...terminal, status: SessionStatus.Idle }, awaitingInput: true, onSelect: () => {} }),
    ),
  )

  expect(html).toContain(`data-tone="${SessionStatusTone.Attention}"`)
})

it("searches title, project, model and provider name within the provider chip", () => {
  const sessions = [{ ...terminal, cwd: "/Users/fixture/projects/lumen-web" }, chat, codexCli, codexDesktop]

  expect(filterSessions(sessions, "codex", ProviderFilterValue.All).map((session) => session.id)).toEqual([codexCli.id, codexDesktop.id])
  expect(filterSessions(sessions, "LUMEN", ProviderFilterValue.All)).toHaveLength(1)
  expect(filterSessions(sessions, "sonnet", ProviderFilterValue.All).map((session) => session.id)).toEqual([terminal.id])
  expect(filterSessions(sessions, "sprint", ProviderFilterValue.Codex)).toEqual([])
  expect(filterSessions(sessions, " ", ProviderFilterValue.Claude)).toHaveLength(2)
})

it("splits every case-insensitive match for highlighting", () => {
  expect(matchParts("Codex codex", "CODEX")).toEqual([
    { text: "Codex", match: true },
    { text: " ", match: false },
    { text: "codex", match: true },
  ])

  expect(matchParts("plain", "")).toEqual([{ text: "plain", match: false }])
})

it("leads with pinned sessions, newest first, and keeps them out of the project groups", () => {
  const sections = groupByProject(
    sortByRecency([at(chat, 60 * 40, { pinned: true }), at(terminal, 5, { cwd: "/work/one" }), at(codexCli, 60 * 20, { pinned: true })]),
  )

  expect(sections.map((section) => [section.key, section.sessions.map((session) => session.id)])).toEqual([
    [PINNED_GROUP, [codexCli.id, chat.id]],
    ["/work/one", [terminal.id]],
  ])
})

it("names the folder a session works in and shortens the home folder in its path", () => {
  const at = (cwd?: string) => ({ ...terminal, ...(cwd === undefined ? {} : { cwd }) }) as Session

  expect([sessionFolder(at("/Users/someone/Desktop/agents remote")), sessionPath(at("/Users/someone/Desktop/agents remote"))]).toEqual([
    "agents remote",
    "~/Desktop/agents remote",
  ])

  expect(sessionPath(at("/Users/someone"))).toBe("~")
  expect(sessionPath(at("/opt/work"))).toBe("/opt/work")
  expect([sessionFolder(at()), sessionPath(at())]).toEqual([null, null])
})

it("formats compact relative times and falls back to a date after a week", () => {
  expect(relativeTime(NOW - 30_000, NOW, Language.En)).toBeNull()
  expect(relativeTime(NOW - 4 * MINUTE, NOW, Language.En)).toBe("4m")
  expect(relativeTime(NOW - 180 * MINUTE, NOW, Language.En)).toBe("3h")
  expect(relativeTime(NOW - 2 * 1_440 * MINUTE, NOW, Language.En)).toBe("2d")
  expect(relativeTime(NOW - 10 * 1_440 * MINUTE, NOW, Language.En)).toBe("Oct 9")
})

it("orders every list by the last message and never by status events", () => {
  const statusOnly = { ...chat, lastMessageAt: undefined, lastEventAt: NOW }
  const older = at(terminal, 30)
  const newer = at(codexCli, 5)

  expect(sortByRecency([statusOnly, older, newer]).map((session) => session.id)).toEqual([codexCli.id, terminal.id, chat.id])
})

it("puts a session created from the app at its creation time until it has messages", () => {
  const created = { ...chat, lastMessageAt: undefined, lastEventAt: NOW, createdAt: NOW - MINUTE }
  const older = at(terminal, 30)

  expect(sortByRecency([older, created]).map((session) => session.id)).toEqual([chat.id, terminal.id])
})

it("lists a conversation once though an older catalog page knows it under an earlier session id", () => {
  const live = at(terminal, 1)
  const stale = { ...live, id: "earlier-terminal-session", title: "Earlier binding", lastMessageAt: NOW - 90 * MINUTE }
  const other = at(chat, 20)

  expect(mergeSessionPages([live], [stale, other]).map((session) => session.id)).toEqual([terminal.id, chat.id])
})

it("lists a restarted conversation under its newest session though the snapshot still holds the dead ones", () => {
  // A restart binds the conversation anew; the same transcript gives every binding the same last message.
  const dead = at(terminal, 1, { id: "zzz-dead-binding", createdAt: NOW - 90 * MINUTE })
  const untimed = at(terminal, 1, { id: "yyy-untimed-binding", createdAt: undefined })
  const restarted = at(terminal, 1, { id: "aaa-restarted", createdAt: NOW - 2 * MINUTE })

  expect(mergeSessionPages([restarted, untimed, dead], []).map((session) => session.id)).toEqual(["aaa-restarted"])
})

it("shows on each card when the newest message came, blue for the agent and grey for the owner", () => {
  const card = (role?: MessageRole) =>
    renderToStaticMarkup(
      createElement(
        I18nextProvider,
        { i18n: createLanguageInstance(Language.En) },
        createElement(SessionCard, {
          session: { ...terminal, lastMessageAt: Date.now() - 4 * 60_000, ...(role ? { lastMessageRole: role } : {}) },
          onSelect: () => {},
        }),
      ),
    )

  const time = (html: string) => new RegExp(`<span class="([^"]*)" data-testid="${SESSION_CARD_IDS.time}"([^>]*)>([^<]*)<`).exec(html)
  const agent = time(card(MessageRole.Assistant))
  const owner = time(card(MessageRole.User))

  expect(agent?.[2]).toContain('data-author="assistant"')
  expect(agent?.[3]).toBe("4m")
  expect(agent?.[1]?.split(" ")).toContain("text-primary")
  expect(owner?.[2]).toContain('data-author="user"')
  expect(owner?.[3]).toBe("4m")
  expect(owner?.[1]?.split(" ")).not.toContain("text-primary")
  expect(time(card())?.[2]).not.toContain("data-author")
})

it("moves the newest message's author with its time on a live message", () => {
  const snapshot = sessionSnapshot("device")
  const id = snapshot.sessions[0]!.id
  const later = (snapshot.sessions[0]!.lastMessageAt ?? 0) + 1_000
  const next = withLastMessageAt(snapshot, id, later, MessageRole.User)

  expect(next?.sessions[0]).toMatchObject({ lastMessageAt: later, lastMessageRole: MessageRole.User })
  expect(withLastMessageAt(next, id, later - 5_000, MessageRole.Assistant)).toBe(next)
})
