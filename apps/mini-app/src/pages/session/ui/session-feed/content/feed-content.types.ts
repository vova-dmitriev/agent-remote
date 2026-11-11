import { AgentName, SessionTab } from "@/entities/session"
import type { HistoryMessage, AppSnapshot, HistoryStatus } from "@protocol"
import type { useFollowMessages } from "@/pages/session/model/use-follow-messages"
import type { MessageActions } from "@/pages/session/model/types/message-bubble.types"

export interface FeedContentProps {
  sessionId: string
  messages: HistoryMessage[]
  tab: SessionTab
  terminal: AppSnapshot["terminal"]
  agent: AgentName
  historyStatus: HistoryStatus
  available: boolean
  virtualizer: ReturnType<typeof useFollowMessages>["virtualizer"]
  actions?: MessageActions | undefined
}
