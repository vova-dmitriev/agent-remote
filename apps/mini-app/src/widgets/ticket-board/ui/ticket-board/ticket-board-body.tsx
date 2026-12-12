import { TICKET_BOARD_IDS } from "@/widgets/ticket-board/config/test-ids"
import { feedbackText } from "@/shared/lib/i18n"
import { useTranslation } from "@/shared/lib/hooks"
import { Button } from "@/shared/ui/button"
import { Skeleton } from "@/shared/ui/skeleton"
import { mutedTextClass } from "@/shared/ui/text"
import { TicketRowSkeleton } from "../ticket-row/ticket-row-skeleton"
import { TicketSections } from "./ticket-sections"
import type { TicketBoardViewProps } from "./ticket-board.types"

// Uneven summaries read as text, not as a grid of bars.
const SKELETON_SUMMARIES = ["w-[85%]", "w-[60%]", "w-[72%]"]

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

  if (loading || !board) {
    return (
      <div data-testid={TICKET_BOARD_IDS.loading} aria-busy="true">
        <div className="mb-[8px] flex w-fit gap-[8px] rounded-[12px] bg-surface p-[4px]">
          <Skeleton className="h-[30px] w-[64px] rounded-[9px]" />
          <Skeleton className="h-[30px] w-[112px] rounded-[9px] opacity-60" />
        </div>
        <Skeleton className="mx-[4px] my-[9px] h-[10px] w-[96px]" />
        <div className="grid gap-[2px] rounded-[12px] bg-surface">
          {SKELETON_SUMMARIES.map((width) => (
            <TicketRowSkeleton key={width} summaryWidth={width} />
          ))}
        </div>
      </div>
    )
  }

  return <TicketSections board={board} scope={scope} onScope={onScope} onOpen={onOpen} />
}
