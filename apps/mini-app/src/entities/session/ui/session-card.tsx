import { Pin } from "lucide-react"
import { useTranslation } from "@/shared/lib/hooks"
import { Button } from "@/shared/ui/button"
import { cn } from "@/shared/lib/utils"
import { SESSION_CARD_IDS } from "../config/test-ids"
import { sourceNames, sessionTitle, agentName, sessionFolder, sessionPath } from "../lib/labels"
import { sessionStatusLabel } from "../lib/availability"
import { sessionCardBodyClass, sessionCardClass } from "./session-class"
import { SessionStatusDot } from "./status-dot/status-dot"
import { MessageTime } from "./message-time/message-time"
import { UnreadBadge } from "./unread-badge/unread-badge"
import type { SessionCardProps } from "./session-card.types"

export function SessionCard({ session, onSelect, awaitingInput = false, hideFolder = false }: SessionCardProps) {
  const { t } = useTranslation()
  const folder = hideFolder ? null : sessionFolder(session)

  return (
    <Button
      variant="ghost"
      className={cn(sessionCardClass, "h-auto whitespace-normal")}
      data-testid={SESSION_CARD_IDS.root}
      data-session-id={session.id}
      onClick={() => onSelect(session)}
    >
      <div className={sessionCardBodyClass}>
        <span
          className="row-start-2 overflow-hidden text-[11px] leading-[16px] tracking-normal text-ellipsis whitespace-nowrap text-muted-foreground"
          data-testid={SESSION_CARD_IDS.source}
        >
          {folder ? (
            <span data-testid={SESSION_CARD_IDS.folder} title={sessionPath(session) ?? undefined} className="text-foreground/80">
              {folder} ·{" "}
            </span>
          ) : null}
          {agentName(session)} ·{" "}
          <span
            className="font-mono"
            data-testid={SESSION_CARD_IDS.model}
            aria-label={t("modelLabel")}
            title={session.model ?? t("modelUnknown")}
          >
            {session.model ?? t("modelUnknown")}
          </span>{" "}
          · {t(sourceNames[session.target.kind])}
        </span>
        <strong
          className={cn(
            "row-start-1 overflow-hidden text-[15px] leading-[20px] font-medium text-ellipsis whitespace-nowrap",
            session.lastMessageAt === undefined && "col-span-full",
          )}
          data-testid={SESSION_CARD_IDS.title}
        >
          {session.pinned ? (
            <Pin
              size={12}
              role="img"
              aria-label={t("sidebarPinned")}
              data-testid={SESSION_CARD_IDS.pinned}
              className="mr-[4px] inline align-[-1px] text-muted-foreground"
            />
          ) : null}
          {sessionTitle(session, 12) ?? t("selectedChat")}
        </strong>
        <MessageTime session={session} />
        <span
          className="row-start-2 text-[11px] leading-[16px] whitespace-nowrap text-muted-foreground"
          data-testid={SESSION_CARD_IDS.status}
        >
          {t(sessionStatusLabel(session))}
        </span>
      </div>
      <UnreadBadge count={session.unread} />
      <SessionStatusDot session={session} awaitingInput={awaitingInput} />
    </Button>
  )
}
