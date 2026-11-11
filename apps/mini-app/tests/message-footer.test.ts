import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { I18nextProvider } from "react-i18next"
import { expect, it } from "vitest"
import { Language, MessageRole, type HistoryMessage } from "@protocol"
import { AgentName } from "../src/entities/session"
import { createLanguageInstance } from "../src/shared/lib/i18n"
import { MessageBubble } from "../src/pages/session/ui/session-feed/message-bubble"
import { SESSION_FEED_IDS } from "../src/pages/session/config/test-ids"
import type { MessageActions } from "../src/pages/session/model/types/message-bubble.types"

const actions = (canSpeak: boolean): MessageActions => ({
  copy: () => undefined,
  speak: () => undefined,
  reply: () => undefined,
  speaking: null,
  canSpeak,
})

const message = (role: MessageRole): HistoryMessage => ({ id: "m-" + role, role, text: "Synthetic text", occurredAt: 1_700_000_000_000 })

const render = (role: MessageRole, canSpeak = true) =>
  renderToStaticMarkup(
    createElement(
      I18nextProvider,
      { i18n: createLanguageInstance(Language.En) },
      createElement(MessageBubble, { message: message(role), agent: AgentName.Claude, actions: actions(canSpeak) }),
    ),
  )

it("labels the agent's answer and shows its time and actions", () => {
  const agent = render(MessageRole.Assistant)

  expect(agent).toMatch(new RegExp(`data-testid="${SESSION_FEED_IDS.author}"[^>]*>${AgentName.Claude}<`))
  expect(agent).toContain(`data-testid="${SESSION_FEED_IDS.time}"`)
  expect(agent).toContain(`data-testid="${SESSION_FEED_IDS.reply}"`)
  expect(agent).toContain(`data-testid="${SESSION_FEED_IDS.copy}"`)
  expect(agent).toContain(`data-testid="${SESSION_FEED_IDS.speak}"`)
})

it("keeps the owner's message a plain bubble with its time and no author or actions", () => {
  const user = render(MessageRole.User)

  expect(user).toContain('aria-label="You"')
  expect(user).toContain(`data-testid="${SESSION_FEED_IDS.time}"`)
  expect(user).not.toContain(`data-testid="${SESSION_FEED_IDS.author}"`)
  expect(user).not.toContain(`data-testid="${SESSION_FEED_IDS.reply}"`)
})

it("hides the speak action where the browser cannot speak", () => {
  expect(render(MessageRole.Assistant, false)).not.toContain(`data-testid="${SESSION_FEED_IDS.speak}"`)
})
