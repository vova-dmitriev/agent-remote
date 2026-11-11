import type { Meta, StoryObj } from "@storybook/react-vite"
import { ThemePreference } from "@protocol"
import { ProgressRing } from "./progress-ring"

const meta = { component: ProgressRing, args: { value: 0.25 } } satisfies Meta<typeof ProgressRing>

export default meta
type Story = StoryObj<typeof meta>
export const Quarter: Story = {}
export const Full: Story = { args: { value: 1 } }
export const Dark: Story = { globals: { theme: ThemePreference.Dark } }
