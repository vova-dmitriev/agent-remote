import { describe, expect, it } from "vitest"
import type { JiraBoard, JiraIssueSummary } from "@protocol"
import { TicketScope } from "../src/widgets/ticket-board/config/values"
import { boardSections, formatHours, scopeCounts } from "../src/widgets/ticket-board/lib/ticket-view"
import { attachmentBlob } from "../src/widgets/ticket-board/lib/open-attachment"

const issue = (key: string, column: string, mine: boolean): JiraIssueSummary => ({
  key,
  summary: `Synthetic ${key}`,
  status: column,
  column,
  assignee: mine ? "Demo Owner" : "Demo Teammate",
  mine,
  timeSpent: null,
  estimate: null,
  sessions: [],
})

const board: JiraBoard = {
  sprints: ["Demo Sprint"],
  columns: ["To Do", "In Progress", "Review", "Done"],
  issues: [
    issue("DEMO-3", "Review", true),
    issue("DEMO-1", "To Do", false),
    issue("DEMO-2", "In Progress", true),
    issue("DEMO-4", "To Do", true),
  ],
  url: "https://jira.example.test",
}

describe("boardSections", () => {
  it("groups every open ticket by the board's column order, dropping empty columns", () => {
    expect(boardSections(board, TicketScope.Open)).toEqual([
      { column: "To Do", issues: [board.issues[1], board.issues[3]] },
      { column: "In Progress", issues: [board.issues[2]] },
      { column: "Review", issues: [board.issues[0]] },
    ])
  })

  it("keeps only the owner's tickets in Mine", () => {
    expect(boardSections(board, TicketScope.Mine).map((section) => section.issues.map((entry) => entry.key))).toEqual([
      ["DEMO-4"],
      ["DEMO-2"],
      ["DEMO-3"],
    ])
  })

  it("counts the tickets of each scope", () => {
    expect(scopeCounts(board)).toEqual({ [TicketScope.Mine]: 3, [TicketScope.Open]: 4 })
  })
})

describe("formatHours", () => {
  it("shows hours with at most one decimal, and a dash when Jira has none", () => {
    expect(formatHours(48_600)).toBe("13.5h")
    expect(formatHours(7_200)).toBe("2h")
    expect(formatHours(0)).toBe("0h")
    expect(formatHours(null)).toBe("—")
  })
})

describe("attachmentBlob", () => {
  it("hands every file over as inert bytes, whatever type Jira claims", async () => {
    const blob = attachmentBlob({ filename: "page.html", mimeType: "text/html", data: btoa("<script>synthetic</script>") })

    expect(blob.type).toBe("application/octet-stream")
    expect(await blob.text()).toBe("<script>synthetic</script>")
  })
})
