import { AgentName } from "@/entities/session"
import type { HistoryMessage } from "@protocol"

export interface MessageBubbleProps {
  message: HistoryMessage
  agent: AgentName
  sessionId?: string
  /** Reply, read aloud and copy; without them the footer shows only the time. */
  actions?: MessageActions | undefined
}

export interface MessageActions {
  copy: (text: string) => void
  speak: (message: HistoryMessage) => void
  reply: (message: HistoryMessage) => void
  /** The id of the message being read aloud. */
  speaking: string | null
  canSpeak: boolean
}

export interface MessageTextProps {
  id: string
  text: string
}
