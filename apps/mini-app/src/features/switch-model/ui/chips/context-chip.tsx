import { Layers } from "lucide-react"
import { useTranslation } from "@/shared/lib/hooks"
import { ChoiceDropdown, chipTriggerClass } from "@/shared/ui/dropdown"
import { ProgressRing } from "@/shared/ui/progress-ring"
import { SWITCH_MODEL_IDS as IDS } from "@/features/switch-model/config/test-ids"
import { modelChoice } from "@/features/switch-model/lib/model-choice"
import { ContextVariant, contextVariant, withContextVariant } from "@/features/switch-model/lib/context-variant"
import type { ModelChipProps } from "./chip.types"

/** The composer's context chip: the ring shows how full the window is; the menu picks the window. */
export function ContextChip({ session, models, controller, disabled }: ModelChipProps) {
  const { t } = useTranslation()
  const { current, effort } = modelChoice(session, models, controller)
  const context = session.usage?.context

  if (!current) return null
  const variant = contextVariant(current)

  const variants = Object.values(ContextVariant).filter(
    (option) => option === variant || models.some((entry) => entry.id === withContextVariant(current, option)),
  )

  return (
    <ChoiceDropdown
      value={variant}
      label={t("chipContextLabel")}
      triggerLabel={t("chipContext", { value: t(CONTEXT_LABEL[variant]) })}
      icon={Layers}
      leading={context ? <ProgressRing value={context.used / context.window} /> : undefined}
      options={variants.map((option) => ({ value: option, label: t(CONTEXT_LABEL[option]), testId: IDS.contextOption }))}
      onChange={(next) => void controller.switchModel(session, { model: withContextVariant(current, next), ...(effort ? { effort } : {}) })}
      ids={{ root: IDS.contextChip, trigger: IDS.contextTrigger, panel: IDS.contextPanel }}
      triggerClassName={chipTriggerClass}
      disabled={disabled || controller.busy || variants.length < 2}
    />
  )
}

const CONTEXT_LABEL = { [ContextVariant.Standard]: "contextStandard", [ContextVariant.Extended]: "contextExtended" } as const
