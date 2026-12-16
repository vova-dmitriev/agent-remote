import { MessageSquare } from "lucide-react"
import { useTranslation } from "@/shared/lib/hooks"
import { Button } from "@/shared/ui/button"
import { TICKET_ROW_IDS } from "@/widgets/ticket-board/config/test-ids"
import { formatHours } from "@/widgets/ticket-board/lib/ticket-view"
import type { TicketRowProps } from "./ticket-row.types"

/** One sprint ticket: key, summary, status, logged against estimated time and how many chats work on it. */
export function TicketRow({ issue, onOpen }: TicketRowProps) {
  const { t } = useTranslation()
  const chats = issue.sessions.length

  return (
    <Button
      variant="ghost"
      className="flex h-auto w-full flex-col items-stretch gap-[4px] px-[12px] py-[8px] text-left whitespace-normal"
      data-testid={TICKET_ROW_IDS.root}
      data-ticket-key={issue.key}
      onClick={() => onOpen(issue.key)}
    >
      <span className="flex items-center gap-[8px] text-[11px] leading-[16px] text-muted-foreground">
        <span className="font-mono text-foreground/80">{issue.key}</span>
        <span className="rounded-full bg-muted px-[6px] py-[1px] text-foreground" data-testid={TICKET_ROW_IDS.status}>
          {issue.status}
        </span>
        <span className="ml-auto tabular-nums" data-testid={TICKET_ROW_IDS.time} title={t("ticketTime")}>
          {formatHours(issue.timeSpent)} / {formatHours(issue.estimate)}
        </span>
      </span>
      <strong className="line-clamp-2 text-[15px] leading-[20px] font-medium">{issue.summary}</strong>
      <span
        className="flex items-center gap-[4px] text-[11px] leading-[16px] text-muted-foreground"
        data-testid={TICKET_ROW_IDS.chats}
        data-count={chats}
      >
        <MessageSquare aria-hidden="true" size={12} />
        {chats ? t("ticketChats", { count: chats }) : t("ticketNoChat")}
      </span>
    </Button>
  )
}
