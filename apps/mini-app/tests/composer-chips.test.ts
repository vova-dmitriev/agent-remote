import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { I18nextProvider } from "react-i18next"
import { expect, it } from "vitest"
import { Language, PermissionMode, ReasoningEffort, type AgentModel, type Session } from "@protocol"
import { createLanguageInstance } from "../src/shared/lib/i18n"
import {
  ContextChip,
  ContextVariant,
  contextVariant,
  EffortChip,
  SWITCH_MODEL_IDS,
  withContextVariant,
  type SwitchModelController,
} from "../src/features/switch-model"
import { ModeChip, SWITCH_MODE_IDS, type SwitchModeController } from "../src/features/switch-permission-mode"
import { terminalSession } from "../.storybook/fixtures/session"

const efforts = [ReasoningEffort.Low, ReasoningEffort.Medium, ReasoningEffort.High]

const models: AgentModel[] = [
  { id: "opus", efforts },
  { id: "opus[1m]", efforts },
]

const session: Session = {
  ...terminalSession,
  model: "opus",
  effort: ReasoningEffort.High,
  permissionMode: PermissionMode.Auto,
  usage: {
    tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    costUsd: 0,
    context: { used: 50_000, window: 200_000 },
  },
}

const models$ = { switchModel: async () => undefined, chosen: () => undefined, busy: false, error: "" } as unknown as SwitchModelController
const modes = { switchMode: async () => undefined, busy: false, error: "" } as unknown as SwitchModeController

const render = (element: ReturnType<typeof createElement>) =>
  renderToStaticMarkup(createElement(I18nextProvider, { i18n: createLanguageInstance(Language.En) }, element))

it("names and switches the context window by the model id suffix", () => {
  expect(withContextVariant("opus", ContextVariant.Extended)).toBe("opus[1m]")
  expect(withContextVariant("opus[1m]", ContextVariant.Standard)).toBe("opus")
  expect(contextVariant("haiku")).toBe(ContextVariant.Standard)
  expect(contextVariant("opus[1m]")).toBe(ContextVariant.Extended)
})

it("shows the mode, the context fill and the effort", () => {
  const props = { session, models, controller: models$, disabled: false }

  expect(render(createElement(ModeChip, { session, controller: modes, disabled: false }))).toMatch(
    new RegExp(`data-testid="${SWITCH_MODE_IDS.trigger}"[^>]*data-value="auto"`),
  )

  expect(render(createElement(ContextChip, props))).toContain('data-value="0.25"')

  expect(render(createElement(EffortChip, props))).toMatch(
    new RegExp(`data-testid="${SWITCH_MODEL_IDS.effortTrigger}"[^>]*data-value="high"`),
  )
})

it("leaves the ring out while the session has no context fill", () => {
  const html = render(
    createElement(ContextChip, { session: { ...session, usage: undefined }, models, controller: models$, disabled: false }),
  )

  expect(html).not.toContain('data-value="0')
})
