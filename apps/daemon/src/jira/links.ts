import { basename } from 'node:path';
import { AgentProvider, JIRA_LIMITS, type JiraLinkedSession, type Session } from '@protocol';

// ponytail: also catches look-alikes such as UTF-8; harmless, only keys on the board are looked up.
const TITLE_KEY = /(?<![\p{L}\p{N}])(\p{L}[\p{L}\p{N}]+-\d+)(?![\p{L}\p{N}])/gu;

/** The tickets a chat names: every key in its title, in any case (`ETC-1540 plan`, `Review ETC-1407`). */
export function ticketKeysOf(title: string | undefined): string[] {
  const keys = [...(title ?? '').matchAll(TITLE_KEY)].map(([, key]) => (key ?? '').toUpperCase());

  return [...new Set(keys)];
}

/** Each ticket key's chats, newest first. */
export function linkSessions(sessions: readonly Session[]): Map<string, JiraLinkedSession[]> {
  const links = new Map<string, JiraLinkedSession[]>();

  for (const session of sessions) {
    for (const key of ticketKeysOf(session.title)) {
      const linked = links.get(key) ?? [];

      linked.push({
        sessionId: session.id,
        title: (session.title ?? key).slice(0, 512),
        status: session.status,
        provider: session.target.kind.startsWith(AgentProvider.Codex)
          ? AgentProvider.Codex
          : AgentProvider.Claude,
        project: session.cwd ? basename(session.cwd) || null : null,
        lastMessageAt: session.lastMessageAt ?? null,
      });

      links.set(key, linked);
    }
  }

  for (const linked of links.values()) {
    linked.sort((a, b) => (b.lastMessageAt ?? 0) - (a.lastMessageAt ?? 0));
    linked.splice(JIRA_LIMITS.maxSessionsPerIssue);
  }

  return links;
}

/** Every session the device knows, page after page; the cap keeps one board read bounded. */
export function allSessions(
  page: (cursor?: string) => { sessions: Session[]; nextCursor: string | null },
  cap = 2000,
): Session[] {
  const sessions: Session[] = [];
  let cursor: string | undefined;

  // ponytail: a linear walk of the stored sessions on every board read; index titles if this grows slow.
  do {
    const next = page(cursor);

    sessions.push(...next.sessions);
    cursor = next.nextCursor ?? undefined;
  } while (cursor && sessions.length < cap);

  return sessions.slice(0, cap);
}
