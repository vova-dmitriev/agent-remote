import type { Meta, StoryObj } from "@storybook/react-vite"
import { ErrorCode, Language, ThemePreference } from "@protocol"
import { TicketScope } from "@/widgets/ticket-board/config/values"
import { demoBoard } from "@/widgets/ticket-board/lib/fixtures"
import { TicketBoardView } from "./ticket-board-view"

const meta = {
  component: TicketBoardView,
  title: "Widgets/Ticket board",
  args: {
    board: demoBoard,
    configured: true,
    loading: false,
    refreshing: false,
    error: null,
    scope: TicketScope.Mine,
    onScope: () => {},
    onRefresh: () => {},
    onOpen: () => {},
  },
} satisfies Meta<typeof TicketBoardView>

export default meta
type Story = StoryObj<typeof meta>

export const Mine: Story = {}
export const AllOpen: Story = { args: { scope: TicketScope.Open } }
export const EmptySprint: Story = { args: { board: { ...demoBoard, issues: [] } } }
export const NotConfigured: Story = { args: { board: undefined, configured: false } }
export const Offline: Story = { args: { board: undefined, error: ErrorCode.DEVICE_OFFLINE } }
export const Loading: Story = { args: { board: undefined, loading: true } }
export const Dark: Story = { globals: { theme: ThemePreference.Dark } }
export const English: Story = { globals: { language: Language.En } }
