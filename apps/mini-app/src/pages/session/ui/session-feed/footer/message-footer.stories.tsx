import type { Meta, StoryObj } from "@storybook/react-vite"
import { fn } from "storybook/test"
import { MessageRole } from "@protocol"
import { MessageFooter } from "./message-footer"

const message = { id: "synthetic-footer", role: MessageRole.Assistant, occurredAt: 1700000000000, text: "Synthetic answer." }

const meta = {
  component: MessageFooter,
  args: {
    message,
    text: message.text,
    actions: { copy: fn(), speak: fn(), reply: fn(), speaking: null, canSpeak: true },
  },
} satisfies Meta<typeof MessageFooter>

export default meta
export const Actions: StoryObj<typeof meta> = {}
export const Speaking: StoryObj<typeof meta> = { args: { actions: { ...meta.args.actions, speaking: message.id } } }
export const TimeOnly: StoryObj<typeof meta> = { args: { actions: undefined } }
