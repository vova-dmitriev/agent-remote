import type { Meta, StoryObj } from "@storybook/react-vite"
import { Language, ThemePreference } from "@protocol"
import { SendButton } from "./send-button"

const meta = { component: SendButton, args: { disabled: false } } satisfies Meta<typeof SendButton>

export default meta
type Story = StoryObj<typeof meta>
export const Ready: Story = {}
export const Disabled: Story = { args: { disabled: true } }
export const Russian: Story = { globals: { language: Language.Ru } }
export const Dark: Story = { globals: { theme: ThemePreference.Dark } }
