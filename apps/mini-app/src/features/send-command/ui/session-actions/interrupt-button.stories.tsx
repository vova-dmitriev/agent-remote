import type { Meta, StoryObj } from "@storybook/react-vite"
import { SessionStatus, ThemePreference } from "@protocol"
import { InterruptButtonStory } from "@storybook-components/actions/interrupt-button-story"
import { terminalSession } from "@storybook-fixtures/session"

const meta = {
  component: InterruptButtonStory,
  args: { session: { ...terminalSession, status: SessionStatus.Running } },
} satisfies Meta<typeof InterruptButtonStory>

export default meta
type Story = StoryObj<typeof meta>
export const Running: Story = {}
export const WaitingPermission: Story = { args: { session: { ...terminalSession, status: SessionStatus.WaitingPermission } } }
export const Dark: Story = { globals: { theme: ThemePreference.Dark } }
