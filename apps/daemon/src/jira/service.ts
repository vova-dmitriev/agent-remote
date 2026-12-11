import {
  CodedError,
  ErrorCode,
  JIRA_ATTACHMENT_INLINE_BYTES,
  JIRA_LIMITS,
  JiraRequestKind,
  type JiraBoard,
  type JiraReply,
  type JiraRequest,
  type Session,
} from '@protocol';
import type { JiraClient } from './client.js';
import { linkSessions } from './links.js';
import {
  ISSUE_FIELDS,
  JiraSprintState,
  issueDetails,
  issueSummary,
  type JiraRestColumn,
  type JiraRestIssue,
} from './mapping.js';

type Client = Pick<JiraClient, 'get' | 'bytes' | 'myself'>;

const PAGE = 100;

/** The owner's sprint board, a ticket and its attachments, with the chats whose titles name each ticket. */
export class JiraService {
  constructor(
    private readonly client: Client,
    private readonly board: number,
    private readonly url: string,
    private readonly sessions: () => readonly Session[],
  ) {}

  async handle(request: JiraRequest): Promise<JiraReply> {
    if (request.kind === JiraRequestKind.Board) {
      return { kind: request.kind, board: await this.readBoard() };
    }

    if (request.kind === JiraRequestKind.Issue) {
      const [issue, me] = await Promise.all([
        this.issue(request.key, ISSUE_FIELDS + ',attachment,comment'),
        this.me(),
      ]);

      const columns = await this.columns();
      const column = columns.find((entry) => entry.statuses.has(issue.fields.status?.id ?? ''))?.name ?? '—';
      const summary = issueSummary(issue, column, me, linkSessions(this.sessions()).get(issue.key));

      return { kind: request.kind, issue: issueDetails(summary, issue) };
    }

    const issue = await this.issue(request.key, 'attachment');
    const file = issue.fields.attachment?.find((entry) => entry.id === request.attachmentId);

    if (!file) {
      throw new CodedError(ErrorCode.NOT_FOUND);
    }

    const data = await this.client.bytes(file.content, JIRA_ATTACHMENT_INLINE_BYTES);
    const mimeType = (file.mimeType ?? 'application/octet-stream').slice(0, 255);

    return {
      kind: request.kind,
      attachment: { filename: file.filename.slice(0, 512), mimeType, data: data.toString('base64') },
    };
  }

  private async readBoard(): Promise<JiraBoard> {
    const [columns, sprints, me] = await Promise.all([
      this.columns(),
      this.client.get<{ values?: { id: number; name: string }[] }>(
        `/rest/agile/1.0/board/${this.board}/sprint`,
        {
          state: JiraSprintState.Active,
        },
      ),
      this.me(),
    ]);

    const active = (sprints.values ?? []).slice(0, 10);
    const issues = (await Promise.all(active.map((sprint) => this.sprintIssues(sprint.id)))).flat();
    const links = linkSessions(this.sessions());
    // The done column is the board's last; open tickets are those in the others.
    const open = columns.slice(0, -1);

    const shown = issues.flatMap((issue) => {
      const column = open.find((entry) => entry.statuses.has(issue.fields.status?.id ?? ''));

      return column && !issue.fields.issuetype?.subtask
        ? [issueSummary(issue, column.name, me, links.get(issue.key))]
        : [];
    });

    return {
      sprints: active.map((sprint) => sprint.name.slice(0, 512)),
      columns: columns.map((column) => column.name),
      issues: shown.slice(0, JIRA_LIMITS.maxIssues),
      url: this.url,
    };
  }

  private async sprintIssues(sprint: number) {
    const issues: JiraRestIssue[] = [];

    // ponytail: at most JIRA_LIMITS.maxIssues per sprint; a bigger sprint would need server-side filtering.
    while (issues.length < JIRA_LIMITS.maxIssues) {
      const page = await this.client.get<{ issues?: JiraRestIssue[]; total?: number }>(
        `/rest/agile/1.0/sprint/${sprint}/issue`,
        { fields: ISSUE_FIELDS, startAt: String(issues.length), maxResults: String(PAGE) },
      );

      issues.push(...(page.issues ?? []));

      if (!page.issues?.length || issues.length >= (page.total ?? 0)) {
        break;
      }
    }

    return issues;
  }

  private async columns() {
    const configuration = await this.client.get<{ columnConfig?: { columns?: JiraRestColumn[] } }>(
      `/rest/agile/1.0/board/${this.board}/configuration`,
    );

    return (configuration.columnConfig?.columns ?? []).slice(0, JIRA_LIMITS.maxColumns).map((column) => ({
      name: column.name.slice(0, 512),
      statuses: new Set(column.statuses.map((entry) => entry.id)),
    }));
  }

  private issue(key: string, fields: string) {
    return this.client.get<JiraRestIssue>(`/rest/api/2/issue/${key}`, { fields });
  }

  private async me() {
    return (await this.client.myself()).name;
  }
}
