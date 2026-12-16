import type { Meta, StoryObj } from "@storybook/react-vite"
import { fn } from "storybook/test"
import { Language, ThemePreference } from "@protocol"
import { StopButton } from "./stop-button"

const meta = { component: StopButton, args: { disabled: false, onStop: fn() } } satisfies Meta<typeof StopButton>

export default meta
type Story = StoryObj<typeof meta>
export const Ready: Story = {}
export const Disabled: Story = { args: { disabled: true } }
export const Russian: Story = { globals: { language: Language.Ru } }
export const Dark: Story = { globals: { theme: ThemePreference.Dark } }
