import type { AppSnapshot, MessageRole } from "@protocol"

/**
 * Raises one session's `lastMessageAt` (and its author) without disturbing list identity: when the time does not move (or the session is
 * unknown) the same snapshot is returned; otherwise only that session object and the array holding it are replaced.
 */
export function withLastMessageAt(
  snapshot: AppSnapshot | null,
  sessionId: string,
  occurredAt: number,
  role: MessageRole,
): AppSnapshot | null {
  const index = snapshot?.sessions.findIndex((session) => session.id === sessionId) ?? -1
  const session = index === -1 ? undefined : snapshot!.sessions[index]

  if (!snapshot || !session || (session.lastMessageAt ?? 0) >= occurredAt) return snapshot

  const sessions = [...snapshot.sessions]

  sessions[index] = { ...session, lastMessageAt: occurredAt, lastMessageRole: role }

  return { ...snapshot, sessions }
}
