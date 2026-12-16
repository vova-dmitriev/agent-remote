import { useState } from "react"
import { useTranslation } from "@/shared/lib/hooks"
import { Button } from "@/shared/ui/button"
import { TICKET_CARD_IDS } from "@/widgets/ticket-board/config/test-ids"
import type { TicketCommentsProps } from "./ticket-card.types"

const SHOWN = 3

/** The newest comments first; the rest behind "show all". Jira markup stays as written. */
export function TicketComments({ comments }: TicketCommentsProps) {
  const { t, language } = useTranslation()
  const [all, setAll] = useState(false)
  const shown = all ? comments : comments.slice(0, SHOWN)

  return (
    <div className="grid gap-[8px]">
      {shown.map((comment) => (
        <article
          key={`${comment.created}-${comment.author}`}
          className="rounded-[8px] bg-muted/50 px-[8px] py-[6px]"
          data-testid={TICKET_CARD_IDS.comment}
        >
          <p className="text-[11px] text-muted-foreground">
            {comment.author} · {new Date(comment.created).toLocaleString(language)}
          </p>
          <p className="text-[13px] [overflow-wrap:anywhere] whitespace-pre-wrap">{comment.body}</p>
        </article>
      ))}
      {!all && comments.length > SHOWN ? (
        <Button variant="ghost" className="justify-self-start" data-testid={TICKET_CARD_IDS.moreComments} onClick={() => setAll(true)}>
          {t("ticketCommentsMore", { count: comments.length })}
        </Button>
      ) : null}
    </div>
  )
}
