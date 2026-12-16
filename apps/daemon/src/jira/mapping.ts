import { JIRA_LIMITS, type JiraIssue, type JiraIssueSummary, type JiraLinkedSession } from '@protocol';

/** The parts of Jira's REST replies the board uses. */
export interface JiraRestIssue {
  key: string;
  fields: {
    summary?: string;
    status?: { id: string; name: string };
    assignee?: { name?: string; displayName?: string } | null;
    timespent?: number | null;
    timeoriginalestimate?: number | null;
    issuetype?: { subtask?: boolean };
    attachment?: { id: string; filename: string; size: number; mimeType?: string; content: string }[];
    comment?: { comments?: { author?: { displayName?: string }; created: string; body?: string }[] };
  };
}

export interface JiraRestColumn {
  name: string;
  statuses: { id: string }[];
}

/** Jira Agile's sprint states the board asks for. */
export const JiraSprintState = { Active: 'active' } as const;

export const ISSUE_FIELDS = 'summary,status,assignee,timespent,timeoriginalestimate,issuetype';

const text = (value: string | undefined, fallback = '') => (value ?? fallback).slice(0, JIRA_LIMITS.maxText);
const label = (value: string | undefined, fallback: string) => (value?.trim() || fallback).slice(0, 512);

const seconds = (value: number | null | undefined) =>
  Number.isSafeInteger(value) && value! >= 0 ? value! : null;

export function issueSummary(
  issue: JiraRestIssue,
  column: string,
  me: string,
  sessions: JiraLinkedSession[] | undefined,
): JiraIssueSummary {
  const { fields } = issue;

  return {
    key: issue.key,
    summary: text(fields.summary),
    status: label(fields.status?.name, 'Unknown'),
    column,
    assignee: fields.assignee ? label(fields.assignee.displayName ?? fields.assignee.name, 'Unknown') : null,
    mine: !!fields.assignee?.name && fields.assignee.name === me,
    timeSpent: seconds(fields.timespent),
    estimate: seconds(fields.timeoriginalestimate),
    sessions: sessions ?? [],
  };
}

export function issueDetails(summary: JiraIssueSummary, issue: JiraRestIssue): JiraIssue {
  const attachments = (issue.fields.attachment ?? []).slice(0, JIRA_LIMITS.maxAttachments).map((file) => ({
    id: file.id,
    filename: label(file.filename, 'attachment'),
    size: Math.max(0, Math.trunc(file.size)),
    mimeType: (file.mimeType ?? 'application/octet-stream').slice(0, 255),
  }));

  const comments = (issue.fields.comment?.comments ?? [])
    .map((comment) => ({
      author: label(comment.author?.displayName, 'Unknown'),
      created: Date.parse(comment.created) || 0,
      body: text(comment.body),
    }))
    .sort((a, b) => b.created - a.created)
    .slice(0, JIRA_LIMITS.maxComments);

  return { ...summary, attachments, comments };
}
