import { SessionTab, type HistoryPageOutcome, type SessionState } from "@/entities/session"
import type { DeviceStatus, HistoryMessage, Session } from "@protocol"
import type { Connection, HistoryStatus, HistoryDirection } from "@/shared/api"
import type { RenameSessionController } from "@/features/rename-session"
import type { RemoveSessionController } from "@/features/remove-session"
import type { ReactNode } from "react"
import type { SwitchModelController } from "@/features/switch-model"
import type { SwitchModeController } from "@/features/switch-permission-mode"
import type { CommandController } from "@/features/send-command"

export interface SessionPageProps {
  session: Session
  state: SessionState
  messages: HistoryMessage[]
  historyStatus?: HistoryStatus
  onHistoryPage?: ((direction: HistoryDirection) => void | Promise<HistoryPageOutcome | void>) | undefined
  readingScope?: string | undefined
  /** Loads the window around a message the rail marks outside the loaded one; false when it could not. */
  onHistoryAround?: ((id: string, cursor?: string) => Promise<boolean>) | undefined
  tab: SessionTab
  setTab: (value: SessionTab) => void
  onBack: () => void
  /** The back arrow; the desktop sidebar layout hides it (the sidebar is the way back). */
  showBack?: boolean
  rename?: RenameSessionController
  /** Hides, archives or ends the session from its menu; absent, the menu offers no removal. */
  remove?: RemoveSessionController
  /** Switches the session's model from its "…" menu; absent, the menu offers no models. */
  switchModel?: SwitchModelController
  /** Switches a Claude session's permission mode from its composer chip; absent, the chip only shows it. */
  switchMode?: SwitchModeController
  controller: CommandController
  /** Opens a subagent's read-only view; the caller passes it only where the session's source can read subagent transcripts. */
  onOpenSubagent?: ((agentId: string) => void) | undefined
  /** Opens a changed file as it is now on the Mac. */
  onOpenFile?: ((path: string) => void) | undefined
  /** Opens the Rules page on this session's tab. */
  onOpenRules: (sessionId: string) => void
  /** Opens the Usage page with this session picked. */
  onOpenUsage?: ((sessionId: string) => void) | undefined
  /** Continues a dead session's conversation in a new session. */
  onResume?: ((session: Session, id: string) => Promise<unknown>) | undefined
}

export interface SessionNoticesProps {
  session: Session
  remove?: RemoveSessionController | undefined
  switchModel?: SwitchModelController | undefined
}

export interface SessionMenuProps {
  session: Session
  state: SessionState
  controller: CommandController
  remove?: RemoveSessionController | undefined
  /** Switches the session's model; absent, the menu offers no models. */
  switchModel?: SwitchModelController | undefined
  onRemoved: () => void
  /** Opens the Usage page with this session picked. */
  onOpenUsage?: ((sessionId: string) => void) | undefined
  onChooseModel: () => void
}

export interface SessionHeaderProps {
  session: Session
  state: SessionState
  controller: CommandController
  onBack: () => void
  onOpenRules: (sessionId: string) => void
  onOpenUsage?: ((sessionId: string) => void) | undefined
  rename?: SessionPageProps["rename"] | undefined
  remove?: SessionPageProps["remove"] | undefined
  switchModel?: SessionPageProps["switchModel"] | undefined
  observed: boolean
  showBack: boolean
  onSearch: (() => void) | undefined
}

export interface PinSessionItemProps {
  pinned: boolean
  onToggle: () => void
}

export interface CopySessionIdItemProps {
  /** The agent's own id of the session. */
  id: string
  onCopied: () => void
}

export interface SessionInputProps {
  /** The mode, context and effort chips over the prompt. */
  chips?: ReactNode
  tab: SessionTab
  session: Session
  controller: CommandController
  connection: Connection
  deviceStatus: DeviceStatus
}

export interface SessionChipsProps {
  session: Session
  state: SessionState
  switchModel?: SwitchModelController | undefined
  switchMode?: SwitchModeController | undefined
}
