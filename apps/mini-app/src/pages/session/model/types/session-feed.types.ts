import { AgentName, HistoryPageOutcome, SessionTab } from "@/entities/session"
import type { HistoryMessage, AppSnapshot, HistoryStatus, HistoryNavigationDirection } from "@protocol"

/** Loads a history page; the outcome tells whether an unchanged edge proves the history there exhausted. */
export type HistoryPageLoader = (direction: HistoryNavigationDirection) => void | Promise<HistoryPageOutcome | void>

export interface SessionFeedProps {
  sessionId: string
  onHistoryPage?: HistoryPageLoader | undefined
  readingScope?: string | undefined
  messages: HistoryMessage[]
  historyStatus?: HistoryStatus
  available?: boolean
  tab: SessionTab
  terminal: AppSnapshot["terminal"]
  agent: AgentName
  /** When the session's newest message happened; newer history is unloaded while the feed ends earlier. */
  newestAt?: number | undefined
  /** Every owner's message of the conversation, loaded or not: the rail marks them all. */
  outline?: readonly HistoryMessage[] | undefined
  /** Loads the window around a message outside the loaded one; false when it could not. */
  onHistoryAround?: ((id: string, cursor?: string) => Promise<boolean>) | undefined
  /** A message to go to from outside the feed (a search match); `at` makes picking the same one again count. */
  focus?: { id: string; cursor?: string | undefined; at: number } | null | undefined
  /** Quotes a message into the composer. */
  onReply?: ((message: HistoryMessage) => void) | undefined
}
