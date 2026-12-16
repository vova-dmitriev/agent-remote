import { Brain } from "lucide-react"
import { useTranslation } from "@/shared/lib/hooks"
import { Button } from "@/shared/ui/button"
import { SWITCH_MODEL_IDS as IDS } from "../config/test-ids"

interface ModelButtonProps {
  onOpen: () => void
  disabled: boolean
}

/** The header's round button to the model and reasoning dialog. */
export function ModelButton({ onOpen, disabled }: ModelButtonProps) {
  const { t } = useTranslation()

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="size-[44px] flex-none rounded-full bg-surface text-foreground shadow-xs hover:bg-surface"
      aria-label={t("sessionModelDialog")}
      title={t("sessionModelDialog")}
      data-testid={IDS.button}
      disabled={disabled}
      onClick={onOpen}
    >
      <Brain aria-hidden="true" size={20} />
    </Button>
  )
}
