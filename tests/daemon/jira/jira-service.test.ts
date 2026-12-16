import { describe, expect, it } from 'vitest';
import {
  CodedError,
  ErrorCode,
  errorCode,
  JIRA_ATTACHMENT_INLINE_BYTES,
  JiraRequestKind,
  jiraReplySchema,
  type Session,
} from '@protocol';
import { JIRA_REPLY_BUDGET_BYTES, JiraService } from '@daemon/jira/service.js';

const status = (id: string, name: string) => ({ id, name });

const issue = (key: string, statusId: string, extra: Record<string, unknown> = {}) => ({
  key,
  fields: {
    summary: `Summary of ${key}`,
    status: status(statusId, `Status ${statusId}`),
    assignee: { name: 'owner', displayName: 'Demo Owner' },
    timespent: 3600,
    timeoriginalestimate: 7200,
    issuetype: { subtask: false },
    ...extra,
  },
});

const routes: Record<string, unknown> = {
  '/rest/api/2/myself': { name: 'owner' },
  '/rest/agile/1.0/board/588/configuration': {
    columnConfig: {
      columns: [
        { name: 'To Do', statuses: [{ id: '1' }] },
        { name: 'In Progress', statuses: [{ id: '3' }] },
        { name: 'Done', statuses: [{ id: '10' }] },
      ],
    },
  },
  '/rest/agile/1.0/board/588/sprint': {
    values: [
      { id: 44, name: 'Sprint 44' },
      { id: 45, name: 'Sprint 45' },
    ],
  },
  '/rest/agile/1.0/sprint/44/issue': {
    issues: [
      issue('DEMO-1', '3'),
      issue('DEMO-2', '1', { assignee: { name: 'colleague', displayName: 'Colleague' } }),
      issue('DEMO-3', '10'),
      issue('DEMO-4', '99'),
      issue('DEMO-5', '3', { issuetype: { subtask: true } }),
    ],
    total: 5,
  },
  '/rest/agile/1.0/sprint/45/issue': {
    issues: [issue('DEMO-6', '1', { assignee: null, timespent: null })],
    total: 1,
  },
  '/rest/api/2/issue/DEMO-1': issue('DEMO-1', '3', {
    attachment: [
      {
        id: '7',
        filename: 'shot.png',
        size: 2048,
        mimeType: 'image/png',
        content: 'https://jira.test/secure/attachment/7/shot.png',
      },
      {
        id: '8',
        filename: 'huge.zip',
        size: 9e6,
        mimeType: 'application/zip',
        content: 'https://jira.test/secure/attachment/8/huge.zip',
      },
    ],
    comment: {
      comments: [
        { author: { displayName: 'First' }, created: '2026-12-01T10:00:00.000+0000', body: 'older' },
        { author: { displayName: 'Second' }, created: '2026-12-02T10:00:00.000+0000', body: 'newer' },
      ],
    },
  }),
};

const client = {
  myself: async () => routes['/rest/api/2/myself'] as { name: string },
  get: async <T>(path: string) => {
    if (!(path in routes)) {
      throw new CodedError(ErrorCode.JIRA_UNAVAILABLE);
    }

    return routes[path] as T;
  },
  bytes: async (url: string, limit: number) => {
    if (url.endsWith('huge.zip')) {
      throw new CodedError(ErrorCode.JIRA_ATTACHMENT_TOO_LARGE);
    }

    expect(limit).toBe(JIRA_ATTACHMENT_INLINE_BYTES);

    return Buffer.from('png-bytes');
  },
};

const chat = {
  id: 's1',
  title: 'DEMO-1: Schedule',
  status: 'idle',
  cwd: '/p/demo',
  target: { kind: 'claude-code-cli' },
};

const service = (sessions: unknown[] = [chat]) =>
  new JiraService(client, 588, 'https://jira.test', () => sessions as Session[]);

describe('JiraService', () => {
  it('lists the active sprints’ tickets by board column, without done, unmapped or subtasks', async () => {
    const reply = await service().handle({ kind: JiraRequestKind.Board });

    if (reply.kind !== JiraRequestKind.Board) {
      throw new Error('board expected');
    }

    expect(reply.board.sprints).toEqual(['Sprint 44', 'Sprint 45']);
    expect(reply.board.columns).toEqual(['To Do', 'In Progress', 'Done']);

    expect(reply.board.issues.map((item) => [item.key, item.column, item.mine])).toEqual([
      ['DEMO-1', 'In Progress', true],
      ['DEMO-2', 'To Do', false],
      ['DEMO-6', 'To Do', false],
    ]);

    expect(reply.board.issues[0]).toMatchObject({ timeSpent: 3600, estimate: 7200, assignee: 'Demo Owner' });
    expect(reply.board.issues[0]!.sessions.map((linked) => linked.sessionId)).toEqual(['s1']);
    expect(reply.board.issues[2]).toMatchObject({ assignee: null, timeSpent: null, sessions: [] });
  });

  it('answers an empty board when no sprint is active', async () => {
    const saved = routes['/rest/agile/1.0/board/588/sprint'];

    routes['/rest/agile/1.0/board/588/sprint'] = { values: [] };
    const reply = await service().handle({ kind: JiraRequestKind.Board });

    routes['/rest/agile/1.0/board/588/sprint'] = saved;
    expect(reply).toMatchObject({ kind: JiraRequestKind.Board, board: { sprints: [], issues: [] } });
  });

  it('reads one ticket with its attachments and comments newest first', async () => {
    const reply = await service().handle({ kind: JiraRequestKind.Issue, key: 'DEMO-1' });

    if (reply.kind !== JiraRequestKind.Issue) {
      throw new Error('issue expected');
    }

    expect(reply.issue.attachments).toEqual([
      { id: '7', filename: 'shot.png', size: 2048, mimeType: 'image/png' },
      { id: '8', filename: 'huge.zip', size: 9e6, mimeType: 'application/zip' },
    ]);

    expect(reply.issue.comments.map((comment) => comment.author)).toEqual(['Second', 'First']);
    expect(reply.issue.comments[0]!.created).toBe(Date.parse('2026-12-02T10:00:00.000Z'));
    expect(reply.issue.sessions).toHaveLength(1);
  });

  it('drops the oldest comments until the ticket fits one relay frame, and sends only what the relay accepts', async () => {
    const body = 'Ж'.repeat(20_000);

    routes['/rest/api/2/issue/DEMO-9'] = issue('DEMO-9', '3', {
      comment: {
        comments: Array.from({ length: 200 }, (_, index) => ({
          author: { displayName: `Author ${index}` },
          created: new Date(Date.UTC(2026, 0, 1) + index * 60_000).toISOString(),
          body,
        })),
      },
    });

    const reply = await service().handle({ kind: JiraRequestKind.Issue, key: 'DEMO-9' });

    if (reply.kind !== JiraRequestKind.Issue) {
      throw new Error('issue expected');
    }

    expect(jiraReplySchema.safeParse(reply).success).toBe(true);
    expect(Buffer.byteLength(JSON.stringify(reply))).toBeLessThanOrEqual(JIRA_REPLY_BUDGET_BYTES);
    expect(reply.issue.comments.length).toBeGreaterThan(0);
    expect(reply.issue.comments[0]!.author).toBe('Author 199');
  });

  it('sends a small attachment inline and refuses a large one', async () => {
    const small = await service().handle({
      kind: JiraRequestKind.Attachment,
      key: 'DEMO-1',
      attachmentId: '7',
    });

    expect(small).toEqual({
      kind: JiraRequestKind.Attachment,
      attachment: {
        filename: 'shot.png',
        mimeType: 'image/png',
        data: Buffer.from('png-bytes').toString('base64'),
      },
    });

    const large = service().handle({ kind: JiraRequestKind.Attachment, key: 'DEMO-1', attachmentId: '8' });

    expect(await large.then(() => undefined, errorCode)).toBe(ErrorCode.JIRA_ATTACHMENT_TOO_LARGE);
  });

  it('answers NOT_FOUND for an attachment the ticket does not have', async () => {
    const missing = service().handle({ kind: JiraRequestKind.Attachment, key: 'DEMO-1', attachmentId: '9' });

    expect(await missing.then(() => undefined, errorCode)).toBe(ErrorCode.NOT_FOUND);
  });
});
