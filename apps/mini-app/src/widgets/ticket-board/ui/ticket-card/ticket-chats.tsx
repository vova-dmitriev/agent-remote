import { MessageSquare } from "lucide-react"
import { useTranslation } from "@/shared/lib/hooks"
import { Button } from "@/shared/ui/button"
import { mutedTextClass } from "@/shared/ui/text"
import { TICKET_CARD_IDS } from "@/widgets/ticket-board/config/test-ids"
import type { TicketChatsProps } from "./ticket-card.types"

/** The chats whose titles name the ticket, newest first; one tap opens the chat. */
export function TicketChats({ sessions, onOpen }: TicketChatsProps) {
  const { t } = useTranslation()

  if (!sessions.length) {
    return (
      <p className={mutedTextClass} data-testid={TICKET_CARD_IDS.noChat}>
        {t("ticketNoChat")}
      </p>
    )
  }

  return (
    <div className="grid gap-[2px]">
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
    </div>
  )
}
