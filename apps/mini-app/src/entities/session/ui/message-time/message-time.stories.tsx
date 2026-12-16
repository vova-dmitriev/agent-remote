import type { Meta, StoryObj } from "@storybook/react-vite"
import { MessageRole } from "@protocol"
import { terminalSession } from "@storybook-fixtures/session"
import { MessageTime } from "./message-time"

const NOW = Date.UTC(2026, 0, 15, 12, 0)

const meta = {
  component: MessageTime,
  args: { now: NOW, session: { ...terminalSession, lastMessageAt: NOW - 4 * 60_000, lastMessageRole: MessageRole.Assistant } },
} satisfies Meta<typeof MessageTime>

export default meta
type Story = StoryObj<typeof meta>
export const AgentReplied: Story = {}
export const OwnerWrote: Story = {
  args: { session: { ...terminalSession, lastMessageAt: NOW - 3 * 3_600_000, lastMessageRole: MessageRole.User } },
}
