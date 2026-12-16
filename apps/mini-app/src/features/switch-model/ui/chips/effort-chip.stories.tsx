import type { Meta, StoryObj } from "@storybook/react-vite"
import { fn } from "storybook/test"
import { ReasoningEffort, ThemePreference } from "@protocol"
import { terminalSession } from "@storybook-fixtures/session"
import { EffortChip } from "./effort-chip"
import type { SwitchModelController } from "@/features/switch-model/model/use-switch-model"

const controller = { switchModel: fn(), chosen: () => undefined, busy: false, error: "" } as unknown as SwitchModelController

const meta = {
  component: EffortChip,
  args: {
    session: { ...terminalSession, model: "opus", effort: ReasoningEffort.High },
    models: [{ id: "opus", efforts: [ReasoningEffort.Low, ReasoningEffort.Medium, ReasoningEffort.High] }],
    controller,
    disabled: false,
  },
} satisfies Meta<typeof EffortChip>

export default meta
type Story = StoryObj<typeof meta>
export const Effort: Story = {}
export const EffortDark: Story = { globals: { theme: ThemePreference.Dark } }
