import type { Meta, StoryObj } from "@storybook/react-vite"
import { ErrorCode, Language, ThemePreference } from "@protocol"
import { demoBoard, demoIssue } from "@/widgets/ticket-board/lib/fixtures"
import { TicketCard } from "./ticket-card"

const meta = {
  component: TicketCard,
  title: "Widgets/Ticket board/Ticket card",
  args: {
    summary: demoBoard.issues[2]!,
    issue: demoIssue,
    loading: false,
    error: null,
    url: demoBoard.url,
    opening: null,
    attachmentError: null,
    onAttachment: () => {},
    onOpenSession: () => {},
    onClose: () => {},
  },
} satisfies Meta<typeof TicketCard>

export default meta
type Story = StoryObj<typeof meta>

export const WithChats: Story = {}
export const Loading: Story = { args: { issue: undefined, loading: true } }
export const NoChat: Story = { args: { summary: demoBoard.issues[0]!, issue: { ...demoIssue, ...demoBoard.issues[0]! } } }
export const AttachmentFailed: Story = { args: { attachmentError: ErrorCode.JIRA_UNAVAILABLE } }
export const Dark: Story = { globals: { theme: ThemePreference.Dark } }
export const English: Story = { globals: { language: Language.En } }
