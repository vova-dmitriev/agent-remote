import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { I18nextProvider } from "react-i18next"
import { expect, it } from "vitest"
import { Language } from "@protocol"
import { createLanguageInstance } from "../src/shared/lib/i18n"
import { COMMAND_IDS } from "../src/features/send-command"
import { ChipsRow } from "../src/features/send-command/ui/composer/chips-row"
import { SendButton } from "../src/features/send-command/ui/composer/controls/send-button"
import { withSlash } from "../src/features/send-command/lib/slash-skills"
import { modelLabel } from "../src/features/create-session/model/launch-options"

const render = (element: ReturnType<typeof createElement>, language: Language = Language.En) =>
  renderToStaticMarkup(createElement(I18nextProvider, { i18n: createLanguageInstance(language) }, element))

it("shows the commands button before the chips", () => {
  const html = render(createElement(ChipsRow, { onCommands: () => undefined }, createElement("span", { id: "chip" })))

  expect(html).toContain(`data-testid="${COMMAND_IDS.chips}"`)
  expect(html.indexOf(`data-testid="${COMMAND_IDS.commands}"`)).toBeLessThan(html.indexOf('id="chip"'))
})

it("starts a slash token at the end of the draft", () => {
  expect(withSlash("")).toBe("/")
  expect(withSlash("fix the build")).toBe("fix the build /")
  expect(withSlash("line\n")).toBe("line\n/")
})

it("shows Send as the round arrow, named for screen readers in both languages", () => {
  const html = render(createElement(SendButton, { disabled: false }))

  expect(html).toContain(`data-testid="${COMMAND_IDS.send}"`)
  expect(html).toContain('aria-label="Send"')
  expect(html).toContain("lucide-arrow-up")
  expect(html).toContain("bg-foreground")
  expect(html).not.toContain("bg-error")
  expect(render(createElement(SendButton, { disabled: false }), Language.Ru)).toContain('aria-label="Отправить"')
})

it("names Claude models as people know them and leaves other ids alone", () => {
  expect(modelLabel("claude-opus-5-5")).toBe("Opus 5.5")
  expect(modelLabel("claude-fable-5-2")).toBe("Fable 5.2")
  expect(modelLabel("claude-opus-5-5[1m]")).toBe("Opus 5.5 · 1M")
  expect(modelLabel("gpt-5.5-codex")).toBe("gpt-5.5-codex")
  expect(modelLabel("opus")).toBe("opus")
})
