import { CapabilityKey, CommandActionType } from "@protocol"
import { useTranslation } from "@/shared/lib/hooks"
import { Button } from "@/shared/ui/button"
import { COMMAND_IDS } from "@/features/send-command/config/test-ids"
import { interruptDisabled } from "@/features/send-command/lib/interrupt"
import type { SessionActionsProps } from "./session-actions.types"

/** The header's Panic: interrupts the agent in one press. */
export function InterruptButton({ session, controller, connection, deviceStatus }: Omit<SessionActionsProps, "children">) {
  const { t } = useTranslation()

  if (!session.capabilities.interrupt) return null
  const disabled = interruptDisabled(controller.busy, session, connection, deviceStatus)

  return (
    <Button
      type="button"
      variant="ghost"
      className="h-[44px] flex-none rounded-full bg-error px-[18px] text-[15px] font-semibold text-error-foreground shadow-xs hover:bg-error hover:text-error-foreground"
      title={t(CapabilityKey.Interrupt)}
      data-testid={COMMAND_IDS.panic}
      disabled={disabled}
      onClick={() => void controller.action({ type: CommandActionType.Interrupt })}
    >
      {t("panic")}
    </Button>
  )
}
