import type { Meta, StoryObj } from "@storybook/react-vite"
import { fn } from "storybook/test"
import { ThemePreference } from "@protocol"
import { VoiceButton } from "./voice-button"

const meta = { component: VoiceButton, args: { onText: fn(), disabled: false } } satisfies Meta<typeof VoiceButton>

export default meta
type Story = StoryObj<typeof meta>
export const Idle: Story = {}
export const Disabled: Story = { args: { disabled: true } }
export const Dark: Story = { globals: { theme: ThemePreference.Dark } }
