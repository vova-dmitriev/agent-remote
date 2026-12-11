import type { Meta, StoryObj } from "@storybook/react-vite"
import { userEvent } from "storybook/test"
import { ErrorCode, Language, ThemePreference } from "@protocol"
import { SESSION_CREATE_IDS } from "@/features/create-session/config/test-ids"
import { StartTicketWork } from "./start-ticket-work"

const meta = {
  component: StartTicketWork,
  title: "Features/Create session/Start ticket work",
  args: {
    ticketKey: "DEMO-1",
    projects: ["/Users/demo/projects/demo-project", "/Users/demo/projects/demo-tools"],
    online: true,
    onStart: async (): Promise<unknown> => undefined,
  },
} satisfies Meta<typeof StartTicketWork>

export default meta
type Story = StoryObj<typeof meta>

const press: Story["play"] = async ({ canvas }) => {
  await userEvent.click(canvas.getByTestId(SESSION_CREATE_IDS.ticket.submit))
}

export const Ready: Story = {}
export const Starting: Story = { args: { onStart: () => new Promise(() => {}) }, play: press }
export const Refused: Story = { args: { onStart: () => Promise.reject(new Error(ErrorCode.INVALID_PROJECT)) }, play: press }
export const NoProjects: Story = { args: { projects: [] } }
export const Offline: Story = { args: { online: false } }
export const Dark: Story = { globals: { theme: ThemePreference.Dark } }
export const English: Story = { globals: { language: Language.En } }
