import { useState } from "react"
import { MessageSquare, Play, Plus } from "lucide-react"
import { useTranslation } from "@/shared/lib/hooks"
import { Button } from "@/shared/ui/button"
import { mutedTextClass } from "@/shared/ui/text"
import { TICKET_CARD_IDS } from "@/widgets/ticket-board/config/test-ids"
import type { TicketChatsProps } from "./ticket-card.types"

const newChat = (startWork: TicketChatsProps["startWork"]) => (startWork ? <div className="pt-[8px]">{startWork}</div> : null)

/** The chats whose titles name the ticket, newest first: Continue opens the newest, a row opens that chat. */
export function TicketChats({ sessions, onOpen, startWork }: TicketChatsProps) {
  const { t } = useTranslation()
  const [creating, setCreating] = useState(false)
  const newest = sessions[0]

  if (!newest) {
    return (
      <>
        <p className={mutedTextClass} data-testid={TICKET_CARD_IDS.noChat}>
          {t("ticketNoChat")}
        </p>
        {newChat(startWork)}
      </>
    )
  }

  return (
    <div className="grid gap-[2px]">
      <div className="flex flex-wrap gap-[8px] pb-[6px]">
        <Button data-testid={TICKET_CARD_IDS.continue} onClick={() => onOpen(newest.sessionId)}>
          <Play aria-hidden="true" size={14} />
          {t("ticketContinue")}
        </Button>
        {startWork && !creating ? (
          <Button variant="outline" data-testid={TICKET_CARD_IDS.newChat} onClick={() => setCreating(true)}>
            <Plus aria-hidden="true" size={14} />
            {t("ticketNewChat")}
          </Button>
        ) : null}
      </div>
      {sessions.map((session) => (
        <Button
          key={session.sessionId}
          variant="ghost"
          className="h-auto justify-start gap-[8px] px-[8px] py-[6px] text-left whitespace-normal"
          data-testid={TICKET_CARD_IDS.chat}
          data-session-id={session.sessionId}
          onClick={() => onOpen(session.sessionId)}
        >
          <MessageSquare aria-hidden="true" size={14} className="flex-none text-muted-foreground" />
          <span className="grid min-w-0">
            <span className="truncate text-[14px]">{session.title}</span>
            <span className="truncate text-[11px] text-muted-foreground">
              {[session.project, session.provider, session.status].filter(Boolean).join(" · ")}
            </span>
          </span>
        </Button>
      ))}
      {creating ? newChat(startWork) : null}
    </div>
  )
}
