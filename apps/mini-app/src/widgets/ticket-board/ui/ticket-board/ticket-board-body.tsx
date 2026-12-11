import { TICKET_BOARD_IDS } from "@/widgets/ticket-board/config/test-ids"
import { feedbackText } from "@/shared/lib/i18n"
import { useTranslation } from "@/shared/lib/hooks"
import { Button } from "@/shared/ui/button"
import { Skeleton } from "@/shared/ui/skeleton"
import { mutedTextClass } from "@/shared/ui/text"
import { TicketSections } from "./ticket-sections"
import type { TicketBoardViewProps } from "./ticket-board.types"

/** What the board shows now: why Jira is missing, the failure with a retry, a placeholder, or the tickets. */
export function TicketBoardBody({ board, configured, loading, error, scope, onScope, onRefresh, onOpen }: TicketBoardViewProps) {
  const { t } = useTranslation()

  if (!configured) {
    return (
      <p className={mutedTextClass + " py-[18px] text-center"} data-testid={TICKET_BOARD_IDS.notConfigured}>
        {t("jiraNotConfigured")}
      </p>
    )
  }

  if (error) {
    return (
      <div className="grid justify-items-center gap-[8px] py-[18px]" data-testid={TICKET_BOARD_IDS.failed}>
        <p className="text-[13px]">{feedbackText(error, t)}</p>
        <Button variant="outline" data-testid={TICKET_BOARD_IDS.retry} onClick={onRefresh}>
          {t("ticketsRetry")}
        </Button>
      </div>
    )
  }

  if (loading || !board) return <Skeleton className="h-[200px] rounded-[12px]" data-testid={TICKET_BOARD_IDS.loading} />

  return <TicketSections board={board} scope={scope} onScope={onScope} onOpen={onOpen} />
}
