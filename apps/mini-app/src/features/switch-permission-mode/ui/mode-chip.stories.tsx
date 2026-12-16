import type { Meta, StoryObj } from "@storybook/react-vite"
import { fn } from "storybook/test"
import { Language, PermissionMode, ThemePreference } from "@protocol"
import { terminalSession } from "@storybook-fixtures/session"
import { ModeChip } from "./mode-chip"
import type { SwitchModeController } from "../model/use-switch-permission-mode"

const controller = { switchMode: fn(), busy: false, error: "" } as unknown as SwitchModeController

const meta = {
  component: ModeChip,
  args: { session: { ...terminalSession, permissionMode: PermissionMode.Auto }, controller, disabled: false },
} satisfies Meta<typeof ModeChip>

export default meta
type Story = StoryObj<typeof meta>
export const Auto: Story = {}
export const Russian: Story = { globals: { language: Language.Ru } }
export const Dark: Story = { globals: { theme: ThemePreference.Dark } }
