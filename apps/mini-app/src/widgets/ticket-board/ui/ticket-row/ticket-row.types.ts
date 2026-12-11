import type { JiraIssueSummary } from "@protocol"

export interface TicketRowProps {
  issue: JiraIssueSummary
  onOpen: (key: string) => void
}
