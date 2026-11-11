import { memo } from "react"
import { MessageRole } from "@protocol"
import { useTranslation } from "@/shared/lib/hooks"
import { AttachmentCard, UnavailableAttachment } from "@/entities/attachment"
import { cn } from "@/shared/lib/utils"
import { displayMessage } from "@/pages/session/lib/message-content"
import { SESSION_FEED_IDS } from "@/pages/session/config/test-ids"
import type { MessageBubbleProps } from "@/pages/session/model/types/message-bubble.types"
import { ToolActivityLine } from "./tool/tool-activity-line"
import { MessageText } from "./message-text"
import { MessageFooter } from "./footer/message-footer"

export const MessageBubble = memo(function MessageBubble({ message, agent, sessionId = "", actions }: MessageBubbleProps) {
  const { t } = useTranslation()

  // Tool calls of a subagent transcript render as compact activity lines, not as messages.
  if (message.tool)
    return <ToolActivityLine id={message.id} tool={message.tool} detail={message.tool.name === message.text ? "" : message.text} />
  const content = displayMessage(message)
  const author = message.role === MessageRole.User ? t("you") : agent

  return (
    <article
      className={cn(messageClass, roleClass[message.role])}
      data-testid={SESSION_FEED_IDS.message}
      data-message-id={message.id}
      aria-label={author}
    >
      <p className={cn("mb-[6px] text-[13px] font-semibold", authorClass[message.role])} data-testid={SESSION_FEED_IDS.author}>
        {author}
      </p>
      <MessageText id={message.id} text={content.text} />
      {content.missingFiles.map((name, index) => (
        <UnavailableAttachment key={name + ":" + index} name={name} />
      ))}
      {message.attachments?.map((attachment) => (
        <AttachmentCard key={attachment.id} sessionId={sessionId} attachment={attachment} />
      ))}
      <MessageFooter message={message} text={content.text} actions={actions} />
    </article>
  )
})

const messageClass = "mb-[12px] [&>div]:text-[15px] [&>div]:leading-[1.6] [&>div]:wrap-anywhere"

// The owner's messages are bubbles on the right; the agent's answers run on the page, left, without one.
const roleClass: Record<MessageRole, string> = {
  [MessageRole.User]: "ml-auto w-fit max-w-[86%] rounded-[20px] bg-message-user px-[16px] py-[12px] shadow-xs",
  [MessageRole.Assistant]: "max-w-[min(100%,72ch)] py-[12px]",
}

const authorClass: Record<MessageRole, string> = {
  [MessageRole.User]: "text-primary",
  [MessageRole.Assistant]: "text-danger",
}
