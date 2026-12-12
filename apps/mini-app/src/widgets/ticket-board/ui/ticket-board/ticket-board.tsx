import { useState } from "react"
import { useSessionChoice } from "@/shared/lib/session-choice"
import { TicketScope } from "@/widgets/ticket-board/config/values"
import { useTicket, useTicketAttachment, useTicketBoard } from "@/widgets/ticket-board/model/use-jira"
import { openAttachment } from "@/widgets/ticket-board/lib/open-attachment"
import { TicketCard } from "../ticket-card/ticket-card"
import { TicketBoardView } from "./ticket-board-view"
import type { TicketBoardProps } from "./ticket-board.types"

const TICKET_SCOPE_STORAGE_KEY = "agent-remote:ticket-scope"

/** The Tasks tab: the sprint board read through the owner's Mac, and the ticket the owner opened. */
export function TicketBoard({ deviceId, configured, onOpenSession, startWork }: TicketBoardProps) {
  const [scope, setScope] = useSessionChoice(TICKET_SCOPE_STORAGE_KEY, Object.values(TicketScope), TicketScope.Mine)
  const [key, setKey] = useState<string | null>(null)
  const board = useTicketBoard(deviceId, configured)
  const ticket = useTicket(deviceId, key)
  const attachment = useTicketAttachment(deviceId, openAttachment)
  const summary = board.data?.issues.find((issue) => issue.key === key) ?? null

  const close = () => {
    setKey(null)
    attachment.reset()
  }

  return (
    <>
      <TicketBoardView
        board={board.data}
        configured={configured}
        loading={board.isPending}
        refreshing={board.isFetching}
        error={board.error?.message ?? null}
        scope={scope}
        onScope={setScope}
        onRefresh={() => void board.refetch()}
        onOpen={setKey}
      />
      {key && board.data ? (
        <TicketCard
          summary={summary}
          issue={ticket.data}
          loading={ticket.isPending}
          error={ticket.error?.message ?? null}
          url={board.data.url}
          opening={attachment.opening}
          attachmentError={attachment.error}
          onAttachment={(attachmentId) => void attachment.read(key, attachmentId)}
          onOpenSession={(sessionId) => {
            close()
            onOpenSession(sessionId)
          }}
          onClose={close}
          startWork={summary && startWork ? startWork(summary) : undefined}
        />
      ) : null}
    </>
  )
}
