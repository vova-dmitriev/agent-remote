import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { I18nextProvider } from "react-i18next"
import { expect, it } from "vitest"
import { ConnectionStatus, DeviceStatus, Language, SessionStatus, type Session } from "@protocol"
import { createLanguageInstance } from "../src/shared/lib/i18n"
import { COMMAND_IDS, InterruptButton, type CommandController } from "../src/features/send-command"
import { ModelButton, SWITCH_MODEL_IDS } from "../src/features/switch-model"
import { terminalSession } from "../.storybook/fixtures/session"

const controller = { busy: false, action: async () => undefined } as unknown as CommandController

const render = (element: ReturnType<typeof createElement>) =>
  renderToStaticMarkup(createElement(I18nextProvider, { i18n: createLanguageInstance(Language.En) }, element))

const panic = (session: Session) =>
  render(createElement(InterruptButton, { session, controller, connection: ConnectionStatus.Online, deviceStatus: DeviceStatus.Online }))

it("shows a plain Stop while the agent works", () => {
  for (const status of [SessionStatus.Running, SessionStatus.WaitingPermission, SessionStatus.WaitingInput]) {
    const html = panic({ ...terminalSession, status })

    expect(html).toContain(`data-testid="${COMMAND_IDS.panic}"`)
    expect(html).toMatch(/>Stop</)
    expect(html).not.toContain("bg-error")
    expect(html).not.toMatch(new RegExp(`data-testid="${COMMAND_IDS.panic}"[^>]*disabled`))
  }
})

it("hides Stop while the agent is idle, after the session ended and without interrupt", () => {
  expect(panic({ ...terminalSession, status: SessionStatus.Idle })).toBe("")
  expect(panic({ ...terminalSession, status: SessionStatus.Ended })).toBe("")

  const capabilities = { ...terminalSession.capabilities, interrupt: false }

  expect(panic({ ...terminalSession, status: SessionStatus.Running, capabilities })).toBe("")
})

it("shows the model button", () => {
  expect(render(createElement(ModelButton, { onOpen: () => undefined, disabled: false }))).toContain(
    `data-testid="${SWITCH_MODEL_IDS.button}"`,
  )
})
