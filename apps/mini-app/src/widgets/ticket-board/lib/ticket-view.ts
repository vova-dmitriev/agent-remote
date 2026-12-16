import type { JiraBoard, JiraIssueSummary } from "@protocol"
import { TicketScope } from "@/widgets/ticket-board/config/values"

const HOUR_SECONDS = 3600

const inScope = (issue: JiraIssueSummary, scope: TicketScope) => scope === TicketScope.Open || issue.mine

/** The scope's tickets grouped by board column, in the board's column order; columns without tickets are left out. */
export function boardSections(board: JiraBoard, scope: TicketScope) {
  return board.columns
    .map((column) => ({ column, issues: board.issues.filter((issue) => issue.column === column && inScope(issue, scope)) }))
    .filter((section) => section.issues.length > 0)
}

export function scopeCounts(board: JiraBoard): Record<TicketScope, number> {
  return {
    [TicketScope.Mine]: board.issues.filter((issue) => issue.mine).length,
    [TicketScope.Open]: board.issues.length,
  }
}

/** Jira's seconds as hours with at most one decimal (`13.5h`); a dash when Jira has none. */
export function formatHours(seconds: number | null) {
  return seconds === null ? "—" : `${Math.round((seconds / HOUR_SECONDS) * 10) / 10}h`
}
