import { AgentProvider, SessionStatus, type JiraBoard, type JiraIssue, type JiraIssueSummary } from "@protocol"

const issue = (key: string, column: string, mine: boolean, chats = 0): JiraIssueSummary => ({
  key,
  summary: `Synthetic ticket ${key} with a summary that may wrap on a phone`,
  status: column,
  column,
  assignee: mine ? "Demo Owner" : "Demo Teammate",
  mine,
  timeSpent: mine ? 48_600 : null,
  estimate: 57_600,
  sessions: Array.from({ length: chats }, (_, index) => ({
    sessionId: `demo-session-${key}-${index}`,
    title: `${key}: Synthetic chat ${index + 1}`,
    status: index ? SessionStatus.Idle : SessionStatus.Running,
    provider: index ? AgentProvider.Codex : AgentProvider.Claude,
    project: "demo-project",
    lastMessageAt: 1_700_000_000_000 - index,
  })),
})

/** A synthetic sprint: three columns, the owner's tickets mixed with a teammate's. */
export const demoBoard: JiraBoard = {
  sprints: ["Demo Sprint 7"],
  columns: ["To Do", "In Progress", "Review", "Done"],
  issues: [
    issue("DEMO-1", "To Do", true),
    issue("DEMO-2", "To Do", false),
    issue("DEMO-3", "In Progress", true, 2),
    issue("DEMO-4", "In Progress", false, 1),
    issue("DEMO-5", "Review", true, 1),
  ],
  url: "https://jira.example.test",
}

export const demoIssue: JiraIssue = {
  ...demoBoard.issues[2]!,
  attachments: [
    { id: "101", filename: "synthetic-log.txt", size: 2_048, mimeType: "text/plain" },
    { id: "102", filename: "synthetic-recording.mp4", size: 12_000_000, mimeType: "video/mp4" },
  ],
  comments: Array.from({ length: 5 }, (_, index) => ({
    author: index % 2 ? "Demo Teammate" : "Demo Owner",
    created: 1_700_000_000_000 - index * 3_600_000,
    body: `Synthetic comment ${index + 1}.\nA second line keeps its break.`,
  })),
}
