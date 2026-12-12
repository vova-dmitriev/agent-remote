import { TicketScope } from "@/widgets/ticket-board/config/values"
import { boardSections, scopeCounts } from "@/widgets/ticket-board/lib/ticket-view"
import { TICKET_BOARD_IDS } from "@/widgets/ticket-board/config/test-ids"
import { ChevronDown, ChevronRight } from "lucide-react"
import { useCollapsedKeys } from "@/shared/lib/collapsed"
import { useTranslation } from "@/shared/lib/hooks"
import { Button } from "@/shared/ui/button"
import { mutedTextClass } from "@/shared/ui/text"
import { Segmented } from "../segmented/segmented"
import { TicketRow } from "../ticket-row/ticket-row"
import type { TicketSectionsProps } from "./ticket-board.types"

const COLLAPSED_COLUMNS_STORAGE_KEY = "agent-remote:collapsed-ticket-columns"

/** Mine or all open, then the scope's tickets under their board columns. */
export function TicketSections({ board, scope, onScope, onOpen }: TicketSectionsProps) {
  const { t } = useTranslation()
  const counts = scopeCounts(board)
  const sections = boardSections(board, scope)
  const { collapsed, toggle } = useCollapsedKeys(COLLAPSED_COLUMNS_STORAGE_KEY)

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
      {sections.map((section) => {
        const open = !collapsed.has(section.column)
        const Chevron = open ? ChevronDown : ChevronRight

        return (
          <div key={section.column} className="mb-[12px]" data-testid={TICKET_BOARD_IDS.section} data-column={section.column}>
            <h2>
              <Button
                variant="ghost"
                className="h-auto w-full justify-start gap-[6px] px-[4px] py-[6px] text-[12px] font-normal text-muted-foreground uppercase has-[>svg]:px-[4px]"
                aria-expanded={open}
                data-testid={TICKET_BOARD_IDS.sectionToggle}
                data-column={section.column}
                onClick={() => toggle(section.column)}
              >
                <Chevron aria-hidden="true" size={14} className="shrink-0" />
                <span className="truncate">{section.column}</span>
                <span className="font-mono tabular-nums">{section.issues.length}</span>
              </Button>
            </h2>
            {open ? (
              <div className="grid gap-[2px] rounded-[12px] bg-surface">
                {section.issues.map((issue) => (
                  <TicketRow key={issue.key} issue={issue} onOpen={onOpen} />
                ))}
              </div>
            ) : null}
          </div>
        )
      })}
      {sections.length ? null : (
        <p className={mutedTextClass + " py-[18px] text-center"} data-testid={TICKET_BOARD_IDS.empty}>
          {t("ticketsEmpty")}
        </p>
      )}
    </>
  )
}
