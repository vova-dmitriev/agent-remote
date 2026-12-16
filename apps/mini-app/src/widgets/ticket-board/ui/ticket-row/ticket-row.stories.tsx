import type { Meta, StoryObj } from "@storybook/react-vite"
import { AgentProvider, Language, SessionStatus, ThemePreference, type JiraIssueSummary } from "@protocol"
import { TicketRow } from "./ticket-row"

const issue: JiraIssueSummary = {
  key: "DEMO-1",
  summary: "Synthetic ticket with a summary long enough to wrap onto a second line in a narrow phone column",
  status: "In Progress",
  column: "In Progress",
  assignee: "Demo Owner",
  mine: true,
  timeSpent: 48_600,
  estimate: 57_600,
  sessions: [
    {
      sessionId: "demo-session",
      title: "DEMO-1: Synthetic ticket",
      status: SessionStatus.Idle,
      provider: AgentProvider.Claude,
      project: "demo-project",
      lastMessageAt: 1,
    },
  ],
}

const meta = {
  component: TicketRow,
  title: "Entities/Ticket row",
  args: { issue, onOpen: () => {} },
} satisfies Meta<typeof TicketRow>

export default meta
type Story = StoryObj<typeof meta>

export const WithChat: Story = {}
export const NoChat: Story = { args: { issue: { ...issue, key: "DEMO-2", sessions: [], timeSpent: null, estimate: null } } }
export const Dark: Story = { globals: { theme: ThemePreference.Dark } }
export const English: Story = { globals: { language: Language.En } }
