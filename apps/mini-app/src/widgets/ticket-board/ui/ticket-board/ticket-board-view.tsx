import { RefreshCw } from "lucide-react"
import { TICKET_BOARD_IDS } from "@/widgets/ticket-board/config/test-ids"
import { useTranslation } from "@/shared/lib/hooks"
import { Button } from "@/shared/ui/button"
import { TicketBoardBody } from "./ticket-board-body"
import type { TicketBoardViewProps } from "./ticket-board.types"

/** The active sprint's open tickets, the owner's or all of them, grouped by board column. */
export function TicketBoardView(props: TicketBoardViewProps) {
  const { board, configured, refreshing, onRefresh } = props
  const { t } = useTranslation()

  return (
    <section data-testid={TICKET_BOARD_IDS.root}>
      <div className="flex items-center justify-between gap-[8px] py-[10px]">
        <h1 className="text-[24px]" data-testid={TICKET_BOARD_IDS.title}>
          {board?.sprints.join(", ") || t("ticketsTitle")}
        </h1>
        {configured ? (
          <Button
            variant="ghost"
            size="icon"
            data-testid={TICKET_BOARD_IDS.refresh}
            aria-label={t("ticketsRefresh")}
            disabled={refreshing}
            onClick={onRefresh}
          >
            <RefreshCw className={refreshing ? "animate-spin" : undefined} />
          </Button>
        ) : null}
      </div>
      <TicketBoardBody {...props} />
    </section>
  )
}
