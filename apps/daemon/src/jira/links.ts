import { basename } from 'node:path';
import { AgentProvider, JIRA_LIMITS, type JiraLinkedSession, type Session } from '@protocol';

const TITLE_KEY = /^([A-Z][A-Z0-9]+-\d+):/u;

/** The ticket a chat belongs to: its title starts with the key and a colon (`ETC-1540: …`). */
export function ticketKeyOf(title: string | undefined): string | undefined {
  return title ? TITLE_KEY.exec(title)?.[1] : undefined;
}

/** Each ticket key's chats, newest first. */
export function linkSessions(sessions: readonly Session[]): Map<string, JiraLinkedSession[]> {
  const links = new Map<string, JiraLinkedSession[]>();

  for (const session of sessions) {
    const key = ticketKeyOf(session.title);

    if (!key || !session.title) {
      continue;
    }

    const linked = links.get(key) ?? [];

    linked.push({
      sessionId: session.id,
      title: session.title.slice(0, 512),
      status: session.status,
      provider: session.target.kind.startsWith(AgentProvider.Codex)
        ? AgentProvider.Codex
        : AgentProvider.Claude,
      project: session.cwd ? basename(session.cwd) || null : null,
      lastMessageAt: session.lastMessageAt ?? null,
    });

    links.set(key, linked);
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
