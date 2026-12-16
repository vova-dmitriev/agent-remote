import { Square } from "lucide-react"
import { useTranslation } from "@/shared/lib/hooks"
import { Button } from "@/shared/ui/button"
import { COMMAND_IDS } from "@/features/send-command/config/test-ids"
import { promptControlClass } from "./control-class"

interface StopButtonProps {
  disabled: boolean
  onStop: () => void
}

/** The composer's Stop: takes Send's place while the agent works and the prompt is not being typed in. */
export function StopButton({ disabled, onStop }: StopButtonProps) {
  const { t } = useTranslation()

  return (
    <Button
      type="button"
      size="icon"
      className={`${promptControlClass} bg-foreground text-background hover:bg-foreground hover:text-background`}
      data-testid={COMMAND_IDS.panic}
      aria-label={t("stop")}
      title={t("stop")}
      disabled={disabled}
      onClick={onStop}
    >
      <Square aria-hidden="true" size={14} fill="currentColor" />
    </Button>
  )
}
