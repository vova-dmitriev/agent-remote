import type { Meta, StoryObj } from "@storybook/react-vite"
import { fn } from "storybook/test"
import { ReasoningEffort, ThemePreference } from "@protocol"
import { terminalSession } from "@storybook-fixtures/session"
import { ContextChip } from "./context-chip"
import type { SwitchModelController } from "@/features/switch-model/model/use-switch-model"

const efforts = [ReasoningEffort.Low, ReasoningEffort.Medium, ReasoningEffort.High]
const controller = { switchModel: fn(), chosen: () => undefined, busy: false, error: "" } as unknown as SwitchModelController

const meta = {
  component: ContextChip,
  args: {
    session: {
      ...terminalSession,
      model: "opus",
      usage: { tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, costUsd: 0, context: { used: 120_000, window: 200_000 } },
    },
    models: [
      { id: "opus", efforts },
      { id: "opus[1m]", efforts },
    ],
    controller,
    disabled: false,
  },
} satisfies Meta<typeof ContextChip>

export default meta
type Story = StoryObj<typeof meta>
export const Context: Story = {}
export const Dark: Story = { globals: { theme: ThemePreference.Dark } }
