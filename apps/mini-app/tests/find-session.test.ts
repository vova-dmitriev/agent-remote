import { describe, expect, it, vi } from "vitest"
import type { Session } from "@protocol"
import { findSession } from "../src/app/model/find-session"

const session = (id: string) => ({ id }) as Session

describe("findSession", () => {
  it("takes a session the snapshot already has without asking for pages", async () => {
    const page = vi.fn()

    expect(await findSession("a", [session("a")], page)).toEqual(session("a"))
    expect(page).not.toHaveBeenCalled()
  })

  it("walks the device's pages for an older chat, and stops at the last page or the cap", async () => {
    const pages: Record<string, { sessions: Session[]; nextCursor: string | null }> = {
      first: { sessions: [session("b")], nextCursor: "second" },
      second: { sessions: [session("old")], nextCursor: null },
    }

    expect(await findSession("old", [], async (cursor) => pages[cursor ?? "first"]!)).toEqual(session("old"))
    expect(await findSession("missing", [], async (cursor) => pages[cursor ?? "first"]!)).toBeUndefined()

    const endless = vi.fn(async () => ({ sessions: [session("x")], nextCursor: "again" }))

    expect(await findSession("missing", [], endless, 3)).toBeUndefined()
    expect(endless).toHaveBeenCalledTimes(3)
    expect(await findSession("missing", [], undefined)).toBeUndefined()
  })
})
