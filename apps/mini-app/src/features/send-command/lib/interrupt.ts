import { CapabilityKey, SessionStatus, type DeviceStatus, type Session } from "@protocol"
import type { Connection } from "@/shared/api"
import { canSend } from "@/entities/session"

/** Whether the agent cannot be interrupted now: a command is in flight, the session ended, or the device is out of reach. */
export const interruptDisabled = (busy: boolean, session: Session, connection: Connection, deviceStatus: DeviceStatus) =>
  busy || session.status === SessionStatus.Ended || !canSend(connection, deviceStatus, session, CapabilityKey.Interrupt)
