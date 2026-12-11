import { TicketScope } from "@/widgets/ticket-board/config/values"
import { boardSections, scopeCounts } from "@/widgets/ticket-board/lib/ticket-view"
import { TICKET_BOARD_IDS } from "@/widgets/ticket-board/config/test-ids"
import { useTranslation } from "@/shared/lib/hooks"
import { mutedTextClass } from "@/shared/ui/text"
import { Segmented } from "../segmented/segmented"
import { TicketRow } from "../ticket-row/ticket-row"
import type { TicketSectionsProps } from "./ticket-board.types"

/** Mine or all open, then the scope's tickets under their board columns. */
export function TicketSections({ board, scope, onScope, onOpen }: TicketSectionsProps) {
  const { t } = useTranslation()
  const counts = scopeCounts(board)
  const sections = boardSections(board, scope)

  return (
    <>
      <Segmented
        options={[
          { value: TicketScope.Mine, label: t("ticketScopeMine", { count: counts[TicketScope.Mine] }) },
          { value: TicketScope.Open, label: t("ticketScopeOpen", { count: counts[TicketScope.Open] }) },
        ]}
        value={scope}
        onChange={onScope}
        label={t("ticketsTitle")}
        testId={TICKET_BOARD_IDS.scope}
      />
      {sections.map((section) => (
        <div key={section.column} className="mb-[12px]" data-testid={TICKET_BOARD_IDS.section} data-column={section.column}>
          <h2 className="px-[4px] pb-[4px] text-[12px] text-muted-foreground uppercase">
            {section.column} · {section.issues.length}
          </h2>
          <div className="grid gap-[2px] rounded-[12px] bg-surface">
            {section.issues.map((issue) => (
              <TicketRow key={issue.key} issue={issue} onOpen={onOpen} />
            ))}
          </div>
        </div>
      ))}
      {sections.length ? null : (
        <p className={mutedTextClass + " py-[18px] text-center"} data-testid={TICKET_BOARD_IDS.empty}>
          {t("ticketsEmpty")}
        </p>
      )}
    </>
  )
}
