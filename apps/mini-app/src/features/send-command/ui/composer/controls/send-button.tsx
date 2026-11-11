import { ArrowUp } from "lucide-react"
import { useTranslation } from "@/shared/lib/hooks"
import { Button } from "@/shared/ui/button"
import { COMMAND_IDS } from "@/features/send-command/config/test-ids"
import { promptControlClass } from "./control-class"

/** The composer's Send: the round arrow, the size of the other controls in the row. */
export function SendButton({ disabled }: { disabled: boolean }) {
  const { t } = useTranslation()

  return (
    <Button
      type="submit"
      size="icon"
      className={`${promptControlClass} bg-foreground text-background hover:bg-foreground hover:text-background`}
      data-testid={COMMAND_IDS.send}
      aria-label={t("sendShort")}
      disabled={disabled}
    >
      <ArrowUp aria-hidden="true" size={20} />
    </Button>
  )
}
