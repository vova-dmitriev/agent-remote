import { Square } from "lucide-react"
import { CapabilityKey, CommandActionType } from "@protocol"
import { useTranslation } from "@/shared/lib/hooks"
import { Button } from "@/shared/ui/button"
import { COMMAND_IDS } from "@/features/send-command/config/test-ids"
import { agentWorking, interruptDisabled } from "@/features/send-command/lib/interrupt"
import type { SessionActionsProps } from "./session-actions.types"

/** The header's Stop: interrupts the agent in one press, shown only while the agent works. */
export function InterruptButton({ session, controller, connection, deviceStatus }: Omit<SessionActionsProps, "children">) {
  const { t } = useTranslation()

  if (!session.capabilities.interrupt || !agentWorking(session)) return null
  const disabled = interruptDisabled(controller.busy, session, connection, deviceStatus)

  return (
    <Button
      type="button"
      variant="ghost"
      className="h-[44px] flex-none gap-[6px] rounded-full bg-surface px-[16px] text-[15px] font-semibold text-foreground shadow-xs hover:bg-surface"
      title={t(CapabilityKey.Interrupt)}
      data-testid={COMMAND_IDS.panic}
      disabled={disabled}
      onClick={() => void controller.action({ type: CommandActionType.Interrupt })}
    >
      <Square aria-hidden="true" size={14} />
      {t("stop")}
    </Button>
  )
}
