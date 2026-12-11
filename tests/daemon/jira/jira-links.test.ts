import { describe, expect, it } from 'vitest';
import { AgentProvider, SessionStatus, TargetKind, type Session } from '@protocol';
import { allSessions, linkSessions, ticketKeyOf } from '@daemon/jira/links.js';

const session = (id: string, title: string | undefined, extra: Partial<Session> = {}) =>
  ({
    id,
    title,
    status: SessionStatus.Idle,
    cwd: '/projects/demo-project',
    target: { kind: TargetKind.ClaudeCodeCli },
    ...extra,
  }) as unknown as Session;

describe('ticketKeyOf', () => {
  it('reads the key a chat title starts with', () => {
    expect(ticketKeyOf('DEMO-1540: Schedule change')).toBe('DEMO-1540');
    expect(ticketKeyOf('DEMO-1540: PR review')).toBe('DEMO-1540');
  });

  it('links only an exact uppercase key followed by a colon', () => {
    expect(ticketKeyOf('DEMO-1540 fix')).toBeUndefined();
    expect(ticketKeyOf('demo-1540: fix')).toBeUndefined();
    expect(ticketKeyOf('Overview: /recall')).toBeUndefined();
    expect(ticketKeyOf(undefined)).toBeUndefined();
  });
});

describe('linkSessions', () => {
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
