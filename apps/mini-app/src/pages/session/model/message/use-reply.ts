import type { HistoryMessage } from "@protocol"
import type { CommandController } from "@/features/send-command"
import { useStableCallback } from "@/shared/lib/hooks"
import { quoteMessage } from "./quote-message"

/** Quotes a message in front of the session's draft and puts the caret in the prompt. */
export function useReply(controller: CommandController, sessionId: string) {
  return useStableCallback((message: HistoryMessage) => {
    controller.setPrompt(quoteMessage(message.text, controller.drafts.get(sessionId)))
    document.getElementById("prompt")?.focus()
  })
}
