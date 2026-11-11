import type { PropsWithChildren } from "react"
import { Menu } from "lucide-react"
import { useTranslation } from "@/shared/lib/hooks"
import { Button } from "@/shared/ui/button"
import { COMMAND_IDS } from "@/features/send-command/config/test-ids"

interface ChipsRowProps {
  /** Opens the slash commands and skills list; absent where the session has none. */
  onCommands?: (() => void) | undefined
}

/** The row over the prompt: the commands button and the session's chips (mode, context, effort). */
export function ChipsRow({ onCommands, children }: PropsWithChildren<ChipsRowProps>) {
  const { t } = useTranslation()

  if (!onCommands && !children) return null

  return (
    <div className="mb-[6px] flex items-center gap-[8px] overflow-x-auto [scrollbar-width:none]" data-testid={COMMAND_IDS.chips}>
      {onCommands ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-[36px] flex-none rounded-full bg-surface text-foreground shadow-xs hover:bg-surface"
          aria-label={t("composerCommands")}
          title={t("composerCommands")}
          data-testid={COMMAND_IDS.commands}
          onClick={onCommands}
        >
          <Menu aria-hidden="true" size={18} />
        </Button>
      ) : null}
      {children}
    </div>
  )
}
