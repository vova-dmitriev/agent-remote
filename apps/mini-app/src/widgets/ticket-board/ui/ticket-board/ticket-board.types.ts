import type { ReactNode } from "react"
import type { JiraBoard, JiraIssueSummary } from "@protocol"
import type { TicketScope } from "@/widgets/ticket-board/config/values"

export interface TicketBoardProps {
  deviceId: string | undefined
  /** The snapshot's `jira`: false when the Mac has Jira settings whose credentials do not read. */
  configured: boolean
  onOpenSession: (sessionId: string) => void
  /** What a ticket with no chat offers to start one. */
  startWork?: (issue: JiraIssueSummary) => ReactNode
}

export interface TicketBoardViewProps {
  board: JiraBoard | undefined
  configured: boolean
  loading: boolean
  refreshing: boolean
  error: string | null
  scope: TicketScope
  onScope: (scope: TicketScope) => void
  onRefresh: () => void
  onOpen: (key: string) => void
}

export interface TicketSectionsProps {
  board: JiraBoard
  scope: TicketScope
  onScope: (scope: TicketScope) => void
  onOpen: (key: string) => void
}
