import { describe, expect, it } from 'vitest';
import { AgentProvider, SessionStatus, TargetKind, type Session } from '@protocol';
import { allSessions, linkSessions, ticketKeysOf } from '@daemon/jira/links.js';

const session = (id: string, title: string | undefined, extra: Partial<Session> = {}) =>
  ({
    id,
    title,
    status: SessionStatus.Idle,
    cwd: '/projects/demo-project',
    target: { kind: TargetKind.ClaudeCodeCli },
    ...extra,
  }) as unknown as Session;

describe('ticketKeysOf', () => {
  it('reads every ticket key a chat title mentions, wherever it stands', () => {
    expect(ticketKeysOf('DEMO-1540: Schedule change')).toEqual(['DEMO-1540']);
    expect(ticketKeysOf('DEMO-1540 план реализации')).toEqual(['DEMO-1540']);
    expect(ticketKeysOf('Ревью DEMO-1407')).toEqual(['DEMO-1407']);
    expect(ticketKeysOf('Demo-940 fix')).toEqual(['DEMO-940']);
    expect(ticketKeysOf('DEMO-1 and DEMO-2, DEMO-1 again')).toEqual(['DEMO-1', 'DEMO-2']);
  });

  it('skips a key glued into a longer word or number', () => {
    expect(ticketKeysOf('XDEMO-15 fix')).toEqual(['XDEMO-15']);
    expect(ticketKeysOf('DEMO-1540x')).toEqual([]);
    expect(ticketKeysOf('Overview: /recall')).toEqual([]);
    expect(ticketKeysOf(undefined)).toEqual([]);
  });
});

describe('linkSessions', () => {
  it('links a chat that names two tickets to both', () => {
    const links = linkSessions([session('a', 'DEMO-1 vs DEMO-2 review')]);

    expect(links.get('DEMO-1')?.map((linked) => linked.sessionId)).toEqual(['a']);
    expect(links.get('DEMO-2')?.map((linked) => linked.sessionId)).toEqual(['a']);
  });

  it('never gives one ticket the chats of a longer key', () => {
    const links = linkSessions([session('a', 'DEMO-1540: Schedule change'), session('b', 'DEMO-15: Other')]);

    expect(links.get('DEMO-15')?.map((linked) => linked.sessionId)).toEqual(['b']);
    expect(links.get('DEMO-1540')?.map((linked) => linked.sessionId)).toEqual(['a']);
  });

  it('lists a ticket’s chats newest first with their agent and project', () => {
    const links = linkSessions([
      session('old', 'DEMO-1: First', { lastMessageAt: 1 }),
      session('new', 'DEMO-1: Codex', {
        lastMessageAt: 5,
        status: SessionStatus.Running,
        target: { kind: TargetKind.CodexCli } as Session['target'],
      }),
    ]);

    expect(links.get('DEMO-1')).toEqual([
      {
        sessionId: 'new',
        title: 'DEMO-1: Codex',
        status: SessionStatus.Running,
        provider: AgentProvider.Codex,
        project: 'demo-project',
        lastMessageAt: 5,
      },
      {
        sessionId: 'old',
        title: 'DEMO-1: First',
        status: SessionStatus.Idle,
        provider: AgentProvider.Claude,
        project: 'demo-project',
        lastMessageAt: 1,
      },
    ]);
  });
});

describe('allSessions', () => {
  it('walks every page of the device’s sessions, up to the cap', () => {
    const pages: Record<string, { sessions: Session[]; nextCursor: string | null }> = {
      first: { sessions: [session('a', 'DEMO-1: a')], nextCursor: 'second' },
      second: { sessions: [session('b', 'DEMO-2: b')], nextCursor: null },
    };

    expect(allSessions((cursor) => pages[cursor ?? 'first']!).map((entry) => entry.id)).toEqual(['a', 'b']);

    expect(allSessions(() => ({ sessions: [session('x', undefined)], nextCursor: 'again' }), 3)).toHaveLength(
      3,
    );
  });
});
