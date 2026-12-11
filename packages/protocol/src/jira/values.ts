/** What the app asks the device about the owner's Jira board. */
export const JiraRequestKind = {
  Board: 'board',
  Issue: 'issue',
  Attachment: 'attachment',
} as const;
export type JiraRequestKind = (typeof JiraRequestKind)[keyof typeof JiraRequestKind];

/** A Jira issue key: project key, dash, number (`ETC-1540`). */
export const JIRA_ISSUE_KEY_PATTERN = /^[A-Z][A-Z0-9]+-\d+$/u;

/** The largest attachment the device sends inline in one frame; a larger one is opened in Jira. */
export const JIRA_ATTACHMENT_INLINE_BYTES = 360 * 1024;

export const JIRA_LIMITS = {
  maxIssues: 500,
  maxColumns: 30,
  maxSessionsPerIssue: 50,
  maxAttachments: 100,
  maxComments: 200,
  maxText: 20_000,
} as const;
