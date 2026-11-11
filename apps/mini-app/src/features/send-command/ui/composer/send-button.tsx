import { useTranslation } from "@/shared/lib/hooks"
import { Button } from "@/shared/ui/button"
import { COMMAND_IDS } from "@/features/send-command/config/test-ids"

/** The composer's Send pill. */
export function SendButton({ disabled }: { disabled: boolean }) {
  const { t } = useTranslation()

  return (
    <Button
      type="submit"
      variant="ghost"
      className="h-[40px] flex-none rounded-full bg-error px-[16px] text-[15px] font-semibold text-error-foreground hover:bg-error hover:text-error-foreground short:h-[30px]"
      data-testid={COMMAND_IDS.send}
      disabled={disabled}
    >
      {t("sendShort")}
    </Button>
  )
}
