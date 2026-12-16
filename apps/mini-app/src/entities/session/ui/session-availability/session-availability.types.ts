import type { Session } from "@protocol"

export interface SessionAvailabilityProps {
  available: boolean
  /** The session the mark stands for; without one a connected mark is idle grey. */
  session?: Session
}
