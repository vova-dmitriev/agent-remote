import { Copy, Reply, Volume2, VolumeX } from "lucide-react"
import type { HistoryMessage } from "@protocol"
import { useTranslation } from "@/shared/lib/hooks"
import { Button } from "@/shared/ui/button"
import { messageTime } from "@/pages/session/lib/message-content"
import { SESSION_FEED_IDS } from "@/pages/session/config/test-ids"
import type { MessageActions } from "@/pages/session/model/types/message-bubble.types"

interface MessageFooterProps {
  message: HistoryMessage
  /** The text a copy takes: what the bubble shows. */
  text: string
  actions?: MessageActions | undefined
}

export function MessageFooter({ message, text, actions }: MessageFooterProps) {
  const { t, language } = useTranslation()
  const speaking = actions?.speaking === message.id

  return (
    <footer className="mt-[8px] flex items-center gap-[4px]" data-testid={SESSION_FEED_IDS.footer}>
      {message.occurredAt > 0 ? (
        <time
          className="mr-auto font-mono text-[11px] leading-none text-muted-foreground tabular-nums"
          dateTime={new Date(message.occurredAt).toISOString()}
          data-testid={SESSION_FEED_IDS.time}
        >
          {messageTime(message.occurredAt, language)}
        </time>
      ) : (
        <span className="mr-auto" />
      )}
      {actions ? (
        <>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={actionClass}
            aria-label={t("messageReply")}
            data-testid={SESSION_FEED_IDS.reply}
            onClick={() => actions.reply(message)}
          >
            <Reply aria-hidden="true" size={18} />
          </Button>
          {actions.canSpeak ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={actionClass}
              aria-label={t(speaking ? "messageStopSpeaking" : "messageSpeak")}
              aria-pressed={speaking}
              data-testid={SESSION_FEED_IDS.speak}
              onClick={() => actions.speak({ ...message, text })}
            >
              {speaking ? <VolumeX aria-hidden="true" size={18} /> : <Volume2 aria-hidden="true" size={18} />}
            </Button>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={actionClass}
            aria-label={t("messageCopy")}
            data-testid={SESSION_FEED_IDS.copy}
            onClick={() => actions.copy(text)}
          >
            <Copy aria-hidden="true" size={18} />
          </Button>
        </>
      ) : null}
    </footer>
  )
}

const actionClass = "size-[36px] text-muted-foreground hover:text-foreground"
