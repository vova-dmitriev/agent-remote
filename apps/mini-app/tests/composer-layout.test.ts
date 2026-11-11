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

it("labels Send with words in both languages", () => {
  expect(render(createElement(SendButton, { disabled: false }))).toMatch(new RegExp(`data-testid="${COMMAND_IDS.send}"[^>]*>Send<`))
  expect(render(createElement(SendButton, { disabled: false }), Language.Ru)).toMatch(/>Отправить</)
})
