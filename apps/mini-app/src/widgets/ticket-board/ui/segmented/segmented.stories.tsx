import type { Meta, StoryObj } from "@storybook/react-vite"
import { ThemePreference } from "@protocol"
import { TicketScope } from "@/widgets/ticket-board/config/values"
import { Segmented } from "./segmented"

const meta = {
  component: Segmented,
  title: "Widgets/Ticket board/Segmented",
  args: {
    options: [
      { value: TicketScope.Mine, label: "Mine · 3" },
      { value: TicketScope.Open, label: "All open · 12" },
    ],
    value: TicketScope.Mine,
    onChange: () => {},
    label: "Tickets",
    testId: "segmented-story",
  },
} satisfies Meta<typeof Segmented>

export default meta
type Story = StoryObj<typeof meta>

export const Mine: Story = {}
export const Open: Story = { args: { value: TicketScope.Open } }
export const Dark: Story = { globals: { theme: ThemePreference.Dark } }
