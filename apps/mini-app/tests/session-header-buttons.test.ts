import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { I18nextProvider } from "react-i18next"
import { expect, it } from "vitest"
import { ConnectionStatus, DeviceStatus, Language, SessionStatus, type Session } from "@protocol"
import { createLanguageInstance } from "../src/shared/lib/i18n"
import { COMMAND_IDS, type CommandController } from "../src/features/send-command"
import { composerState } from "../src/features/send-command/lib/composer-state"
import { StopButton } from "../src/features/send-command/ui/composer/controls/stop-button"
import { ModelButton, SWITCH_MODEL_IDS } from "../src/features/switch-model"
import { terminalSession } from "../.storybook/fixtures/session"

const controller = {
  busy: false,
  action: async () => undefined,
  attachments: { items: [], ready: true },
} as unknown as CommandController

const render = (element: ReturnType<typeof createElement>, language: Language = Language.En) =>
  renderToStaticMarkup(createElement(I18nextProvider, { i18n: createLanguageInstance(language) }, element))

const state = (session: Session, prompt = "") => composerState(controller, prompt, session, ConnectionStatus.Online, DeviceStatus.Online)

it("shows Stop as a round square button in the prompt row, named in both languages", () => {
  const html = render(createElement(StopButton, { disabled: false, onStop: () => undefined }))

  expect(html).toContain(`data-testid="${COMMAND_IDS.panic}"`)
  expect(html).toContain('aria-label="Stop"')
  expect(html).toContain("lucide-square")
  expect(html).not.toContain("bg-error")
  expect(render(createElement(StopButton, { disabled: false, onStop: () => undefined }), Language.Ru)).toContain('aria-label="Стоп"')
})

it("offers Stop while the agent works", () => {
  for (const status of [SessionStatus.Running, SessionStatus.WaitingPermission, SessionStatus.WaitingInput]) {
    const result = state({ ...terminalSession, status })

    expect(result.interruptible).toBe(true)
    expect(result.interruptDisabled).toBe(false)
  }
})

it("keeps Send while the agent is idle, after the session ended and without interrupt", () => {
  expect(state({ ...terminalSession, status: SessionStatus.Idle }).interruptible).toBe(false)
  expect(state({ ...terminalSession, status: SessionStatus.Ended }).interruptible).toBe(false)

  const capabilities = { ...terminalSession.capabilities, interrupt: false }

  expect(state({ ...terminalSession, status: SessionStatus.Running, capabilities }).interruptible).toBe(false)
})

it("counts only a non-blank draft as something to send", () => {
  const running = { ...terminalSession, status: SessionStatus.Running }

  expect(state(running, "  \n").hasText).toBe(false)
  expect(state(running, "fix the build").hasText).toBe(true)
})

it("shows the model button", () => {
  expect(render(createElement(ModelButton, { onOpen: () => undefined, disabled: false }))).toContain(
    `data-testid="${SWITCH_MODEL_IDS.button}"`,
  )
})
