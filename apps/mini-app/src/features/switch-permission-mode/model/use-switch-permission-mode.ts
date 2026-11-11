import { useState } from "react"
import { ErrorCode, type PermissionMode, type Session } from "@protocol"
import { useStableCallback } from "@/shared/lib/hooks"
import { useRuntime } from "@/shared/lib/runtime"

/** Switches a Claude session's permission mode; the device's next snapshot shows the mode it reached. */
export function useSwitchPermissionMode() {
  const runtime = useRuntime()
  const [busy, setBusy] = useState(false)
  /** Why the device refused the last switch, as an error code; empty while the last switch went through. */
  const [error, setError] = useState("")

  const switchMode = useStableCallback(async (session: Session, mode: PermissionMode) => {
    const lease = runtime.current()
    const send = lease?.client.switchPermissionMode

    setError(send ? "" : ErrorCode.CAPABILITY_UNAVAILABLE)
    if (!lease || !send) return
    setBusy(true)

    try {
      await send.call(lease.client, session.id, session.generation, mode)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : ErrorCode.REQUEST_FAILED)
    } finally {
      setBusy(false)
    }
  })

  return { switchMode, busy, error }
}

export type SwitchModeController = ReturnType<typeof useSwitchPermissionMode>
