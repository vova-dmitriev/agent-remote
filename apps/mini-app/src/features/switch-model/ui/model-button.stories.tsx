import type { Meta, StoryObj } from "@storybook/react-vite"
import { fn } from "storybook/test"
import { ThemePreference } from "@protocol"
import { ModelButton } from "./model-button"

const meta = { component: ModelButton, args: { onOpen: fn(), disabled: false } } satisfies Meta<typeof ModelButton>

export default meta
type Story = StoryObj<typeof meta>
export const Ready: Story = {}
export const Disabled: Story = { args: { disabled: true } }
export const Dark: Story = { globals: { theme: ThemePreference.Dark } }
