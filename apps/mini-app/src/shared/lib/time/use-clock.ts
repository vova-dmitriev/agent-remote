import { useEffect, useState } from "react"

/** Relative times ("4m") refresh on this tick; labels change at most once a minute. */
const CLOCK_TICK_MS = 60_000

/** The reference time for groups and relative labels: a fixed value (stories) or `Date.now()` refreshed every tick. */
export function useClock(fixed?: number) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (fixed !== undefined) return

    const timer = window.setInterval(() => setNow(Date.now()), CLOCK_TICK_MS)

    return () => window.clearInterval(timer)
  }, [fixed])

  return fixed ?? now
}
