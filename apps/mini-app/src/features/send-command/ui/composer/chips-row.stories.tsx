import type { Meta, StoryObj } from "@storybook/react-vite"
import { fn } from "storybook/test"
import { ThemePreference } from "@protocol"
import { ChipsRow } from "./chips-row"

const meta = { component: ChipsRow, args: { onCommands: fn() } } satisfies Meta<typeof ChipsRow>

export default meta
type Story = StoryObj<typeof meta>
export const CommandsOnly: Story = {}
export const Dark: Story = { globals: { theme: ThemePreference.Dark } }
