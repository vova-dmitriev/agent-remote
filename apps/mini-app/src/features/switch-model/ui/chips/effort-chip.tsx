import { Gauge } from "lucide-react"
import { useTranslation } from "@/shared/lib/hooks"
import { ChoiceDropdown, chipTriggerClass } from "@/shared/ui/dropdown"
import { ProgressRing } from "@/shared/ui/progress-ring"
import { SWITCH_MODEL_IDS as IDS } from "@/features/switch-model/config/test-ids"
import { modelChoice } from "@/features/switch-model/lib/model-choice"
import type { ModelChipProps } from "./chip.types"

/** The composer's effort chip: the ring fills with the level. */
export function EffortChip({ session, models, controller, disabled }: ModelChipProps) {
  const { t } = useTranslation()
  const { current, model, effort } = modelChoice(session, models, controller)
  const levels = model?.efforts ?? []

  if (!levels.length) return null

  return (
    <ChoiceDropdown
      value={effort}
      label={t("sessionEffort")}
      triggerLabel={t("chipEffort", { value: effort || t("sessionDefaultEffort") })}
      icon={Gauge}
      leading={<ProgressRing value={(levels.findIndex((level) => level === effort) + 1) / levels.length} />}
      options={levels.map((level) => ({ value: level, label: level, testId: IDS.effortChipOption }))}
      onChange={(next) => void (next && controller.switchModel(session, { model: current, effort: next }))}
      ids={{ root: IDS.effortChip, trigger: IDS.effortTrigger, panel: IDS.effortPanel }}
      triggerClassName={chipTriggerClass}
      disabled={disabled || controller.busy}
    />
  )
}
