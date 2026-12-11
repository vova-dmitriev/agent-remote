import { describe, expect, it } from 'vitest';
import {
  AgentProvider,
  deviceFrameSchema,
  FrameType,
  JiraRequestKind,
  jiraRequestSchema,
  projectSessionSchema,
  RELAY_PROTOCOL,
  RelayProtocolFeature,
  serverFrameSchema,
  SessionStatus,
  snapshotSchema,
} from '@protocol';

const requestId = '00000000-0000-4000-8000-000000000001';

const issue = {
  key: 'DEMO-1540',
  summary: 'Schedule change',
  status: 'In Progress',
  column: 'In Progress',
  assignee: 'Demo Owner',
  mine: true,
  timeSpent: 48600,
  estimate: 79200,
  sessions: [
    {
      sessionId: 'session-1',
      title: 'DEMO-1540: Schedule change',
      status: SessionStatus.Idle,
      provider: AgentProvider.Claude,
      project: 'demo-project',
      lastMessageAt: 1796900000000,
    },
  ],
};

describe('Jira frames', () => {
  it('carries a board request to the device and its board back', () => {
    expect(
      serverFrameSchema.safeParse({
        type: FrameType.JiraRequest,
        requestId,
        request: { kind: JiraRequestKind.Board },
      }).success,
    ).toBe(true);

    const result = {
      type: FrameType.JiraResult,
      requestId,
      reply: {
        ok: true,
        jira: {
          kind: JiraRequestKind.Board,
          board: {
            sprints: ['Sprint 44'],
            columns: ['To Do', 'In Progress'],
            issues: [issue],
            url: 'https://jira.test',
          },
        },
      },
    };

    expect(deviceFrameSchema.parse(result)).toEqual(result);
  });

  it('rejects keys and attachment ids that are not Jira shaped', () => {
    expect(jiraRequestSchema.safeParse({ kind: JiraRequestKind.Issue, key: 'DEMO-1' }).success).toBe(true);
    expect(jiraRequestSchema.safeParse({ kind: JiraRequestKind.Issue, key: 'demo-1' }).success).toBe(false);
    expect(jiraRequestSchema.safeParse({ kind: JiraRequestKind.Issue, key: 'DEMO-1 ' }).success).toBe(false);

    expect(
      jiraRequestSchema.safeParse({ kind: JiraRequestKind.Attachment, key: 'DEMO-1', attachmentId: '1a' })
        .success,
    ).toBe(false);
  });

  it('lets the snapshot say whether Jira is configured on the device', () => {
    const snapshot = {
      sessions: [],
      deviceStatus: 'online',
      cursor: { streamId: 'stream', seq: 0 },
      permissions: [],
      terminal: null,
      jira: true,
    };

    expect(snapshotSchema.parse(snapshot).jira).toBe(true);
  });

  it('starts a project session with a title and a first prompt', () => {
    const session = {
      provider: AgentProvider.Claude,
      cwd: '/projects/demo',
      title: 'DEMO-1540: Schedule change',
      prompt: 'DEMO-1540',
    };

    expect(projectSessionSchema.parse(session)).toEqual(session);
  });

  it('raises the relay protocol to the Jira level', () => {
    expect(RelayProtocolFeature.Jira).toBe(19);
    expect(RELAY_PROTOCOL.Current).toBe(19);
  });
});
