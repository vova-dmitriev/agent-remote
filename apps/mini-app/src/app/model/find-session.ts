import type { Session } from "@protocol"

type Page = (cursor?: string) => Promise<{ sessions: Session[]; nextCursor: string | null }>

const MAX_PAGES = 10

/** A session by id: from the snapshot's newest, else from the device's older pages, a bounded number of them. */
export async function findSession(id: string, loaded: readonly Session[], page: Page | undefined, maxPages = MAX_PAGES) {
  const known = loaded.find((session) => session.id === id)

  if (known || !page) return known
  let cursor: string | undefined

  for (let read = 0; read < maxPages; read++) {
    const next = await page(cursor)
    const found = next.sessions.find((session) => session.id === id)

    if (found) return found
    if (!next.nextCursor) return undefined
    cursor = next.nextCursor
  }

  return undefined
}
