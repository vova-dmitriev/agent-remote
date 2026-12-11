import { z } from 'zod';
import { AgentProvider } from '../session/command-values.js';
import { SessionStatus } from '../session/values.js';
import {
  JIRA_ATTACHMENT_INLINE_BYTES,
  JIRA_ISSUE_KEY_PATTERN,
  JIRA_LIMITS,
  JiraRequestKind,
} from './values.js';

const key = z.string().regex(JIRA_ISSUE_KEY_PATTERN).max(64);
const name = z.string().min(1).max(512);
const text = z.string().max(JIRA_LIMITS.maxText);
const seconds = z.number().int().nonnegative().nullable();

export const jiraRequestSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal(JiraRequestKind.Board) }),
  z.strictObject({ kind: z.literal(JiraRequestKind.Issue), key }),
  z.strictObject({
    kind: z.literal(JiraRequestKind.Attachment),
    key,
    attachmentId: z.string().regex(/^\d{1,20}$/u),
  }),
]);
export type JiraRequest = z.infer<typeof jiraRequestSchema>;

/** A session whose title names the issue (`KEY: …`). */
export const jiraLinkedSessionSchema = z.strictObject({
  sessionId: name,
  title: name,
  status: z.enum(SessionStatus),
  provider: z.enum(AgentProvider),
  project: name.nullable(),
  lastMessageAt: z.number().int().nonnegative().nullable(),
});
export type JiraLinkedSession = z.infer<typeof jiraLinkedSessionSchema>;

export const jiraIssueSummarySchema = z.strictObject({
  key,
  summary: text,
  status: name,
  column: name,
  assignee: name.nullable(),
  /** Assigned to the Jira user the device signed in as. */
  mine: z.boolean(),
  timeSpent: seconds,
  estimate: seconds,
  sessions: z.array(jiraLinkedSessionSchema).max(JIRA_LIMITS.maxSessionsPerIssue),
});
export type JiraIssueSummary = z.infer<typeof jiraIssueSummarySchema>;

export const jiraBoardSchema = z.strictObject({
  sprints: z.array(name).max(10),
  /** The board's columns in order, the done column last. */
  columns: z.array(name).max(JIRA_LIMITS.maxColumns),
  issues: z.array(jiraIssueSummarySchema).max(JIRA_LIMITS.maxIssues),
  /** Jira's base URL, to open an issue there. */
  url: z.url().max(2048),
});
export type JiraBoard = z.infer<typeof jiraBoardSchema>;

export const jiraIssueSchema = jiraIssueSummarySchema.extend({
  attachments: z
    .array(
      z.strictObject({
        id: z.string().regex(/^\d{1,20}$/u),
        filename: name,
        size: z.number().int().nonnegative(),
        mimeType: z.string().max(255),
      }),
    )
    .max(JIRA_LIMITS.maxAttachments),
  comments: z
    .array(z.strictObject({ author: name, created: z.number().int().nonnegative(), body: text }))
    .max(JIRA_LIMITS.maxComments),
});
export type JiraIssue = z.infer<typeof jiraIssueSchema>;

export const jiraAttachmentSchema = z.strictObject({
  filename: name,
  mimeType: z.string().max(255),
  /** Base64 of at most `JIRA_ATTACHMENT_INLINE_BYTES` bytes. */
  data: z.base64().max(Math.ceil(JIRA_ATTACHMENT_INLINE_BYTES / 3) * 4),
});
export type JiraAttachment = z.infer<typeof jiraAttachmentSchema>;

export const jiraReplySchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal(JiraRequestKind.Board), board: jiraBoardSchema }),
  z.strictObject({ kind: z.literal(JiraRequestKind.Issue), issue: jiraIssueSchema }),
  z.strictObject({ kind: z.literal(JiraRequestKind.Attachment), attachment: jiraAttachmentSchema }),
]);
export type JiraReply = z.infer<typeof jiraReplySchema>;
