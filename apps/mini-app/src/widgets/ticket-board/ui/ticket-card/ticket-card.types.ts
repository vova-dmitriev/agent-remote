import type { ReactNode } from "react"
import type { JiraIssue, JiraIssueSummary, JiraLinkedSession } from "@protocol"

export interface TicketCardProps {
  /** The board's row, shown at once while the full ticket loads. */
  summary: JiraIssueSummary | null
  issue: JiraIssue | undefined
  loading: boolean
  error: string | null
  /** Jira's base URL. */
  url: string
  /** The attachment being read, and why the last one failed. */
  opening: string | null
  attachmentError: string | null
  onAttachment: (attachmentId: string) => void
  onOpenSession: (sessionId: string) => void
  onClose: () => void
  startWork?: ReactNode
}

export interface TicketChatsProps {
  sessions: JiraLinkedSession[]
  onOpen: (sessionId: string) => void
  /** The new-chat form; with chats it waits behind a button. */
  startWork?: ReactNode
}

export interface TicketCommentsProps {
  comments: JiraIssue["comments"]
}

export interface TicketFilesProps {
  attachments: JiraIssue["attachments"]
  /** Where a file too large for the app opens: the ticket's page in Jira. */
  jiraUrl: string
  opening: string | null
  onOpen: (attachmentId: string) => void
}
