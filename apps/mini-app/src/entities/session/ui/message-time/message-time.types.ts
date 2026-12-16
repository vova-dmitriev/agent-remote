import type { Session } from "@protocol"

export interface MessageTimeProps {
  session: Session
  /** A fixed reference time (stories); live cards follow the clock. */
  now?: number
}
