import { ShieldCheck } from "lucide-react"
import { PermissionMode, type Session } from "@protocol"
import { useTranslation } from "@/shared/lib/hooks"
import { ChoiceDropdown, chipTriggerClass } from "@/shared/ui/dropdown"
import { SWITCH_MODE_IDS as IDS } from "../config/test-ids"
import type { SwitchModeController } from "../model/use-switch-permission-mode"

interface ModeChipProps {
  session: Session
  controller: SwitchModeController
  disabled: boolean
}

const MODE_LABEL = {
  [PermissionMode.Default]: "modeDefault",
  [PermissionMode.AcceptEdits]: "modeAcceptEdits",
  [PermissionMode.Plan]: "modePlan",
  [PermissionMode.Auto]: "modeAuto",
  [PermissionMode.Bypass]: "modeBypass",
} as const

const isMode = (value: string | undefined): value is PermissionMode => Object.values(PermissionMode).some((mode) => mode === value)

/** The composer's permission mode chip; a mode outside Shift+Tab's cycle is refused by the device. */
export function ModeChip({ session, controller, disabled }: ModeChipProps) {
  const { t } = useTranslation()
  const mode = session.permissionMode

  if (!isMode(mode)) return null

  return (
    <ChoiceDropdown
      value={mode}
      label={t("chipModeLabel")}
      triggerLabel={t(MODE_LABEL[mode])}
      icon={ShieldCheck}
      options={Object.values(PermissionMode).map((value) => ({ value, label: t(MODE_LABEL[value]), testId: IDS.option }))}
      onChange={(next) => void controller.switchMode(session, next)}
      ids={{ root: IDS.root, trigger: IDS.trigger, panel: IDS.panel }}
      triggerClassName={chipTriggerClass}
      disabled={disabled || controller.busy}
    />
  )
}
