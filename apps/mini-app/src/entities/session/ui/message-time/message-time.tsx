import { MessageRole } from "@protocol"
import { useTranslation } from "@/shared/lib/hooks"
import { relativeTime, useClock } from "@/shared/lib/time"
import { cn } from "@/shared/lib/utils"
import { SESSION_CARD_IDS } from "@/entities/session/config/test-ids"
import type { MessageTimeProps } from "./message-time.types"

/** When the newest message came: blue when the agent wrote it (a reply to read), grey when the owner did. */
export function MessageTime({ session, now: fixedNow }: MessageTimeProps) {
  const { t, language } = useTranslation()
  const now = useClock(fixedNow)

  if (session.lastMessageAt === undefined) return null

  return (
    <span
      className={cn(
        "col-start-2 row-start-1 self-center justify-self-end text-[11px] leading-[16px] whitespace-nowrap text-muted-foreground tabular-nums",
        session.lastMessageRole === MessageRole.Assistant && "text-primary",
      )}
      data-testid={SESSION_CARD_IDS.time}
      data-author={session.lastMessageRole}
    >
      {relativeTime(session.lastMessageAt, now, language) ?? t("sidebarNow")}
    </span>
  )
}
