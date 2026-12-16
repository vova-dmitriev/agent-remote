import type { AgentProvider } from "@protocol"

export interface StartTicketWorkProps {
  ticketKey: string
  /** Where the device can start a session: its recent folders, or a shared machine's projects. */
  projects: readonly string[]
  online: boolean
  onStart: (cwd: string, provider: AgentProvider) => Promise<unknown>
}
