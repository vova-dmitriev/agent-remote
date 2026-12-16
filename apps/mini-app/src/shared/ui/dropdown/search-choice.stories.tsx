import type { Meta, StoryObj } from "@storybook/react-vite"
import { screen, userEvent } from "storybook/test"
import { Folder } from "lucide-react"
import { ThemePreference } from "@protocol"
import { SearchChoice } from "./search-choice"
import { DROPDOWN_IDS } from "./test-ids"

const meta = {
  component: SearchChoice,
  args: {
    value: "first",
    label: "Synthetic folder",
    triggerLabel: "/synthetic/alpha",
    icon: Folder,
    ids: DROPDOWN_IDS,
    searchLabel: "Search folders",
    onChange: () => {},
    options: [
      { value: "first", label: "/synthetic/alpha", testId: DROPDOWN_IDS.first },
      { value: "second", label: "/synthetic/beta", testId: DROPDOWN_IDS.second },
    ],
  },
} satisfies Meta<typeof SearchChoice>

export default meta
export const Closed: StoryObj<typeof meta> = {}
export const Open: StoryObj<typeof meta> = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByTestId(DROPDOWN_IDS.trigger))
  },
}
export const Filtered: StoryObj<typeof meta> = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByTestId(DROPDOWN_IDS.trigger))
    await userEvent.type(await screen.findByTestId(DROPDOWN_IDS.search), "beta")
  },
}
export const DarkOpen: StoryObj<typeof meta> = { ...Open, globals: { theme: ThemePreference.Dark } }
