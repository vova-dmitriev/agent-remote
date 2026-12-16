import { useEffect, useMemo, useState } from "react"
import type { HistoryMessage } from "@protocol"
import { useStableCallback, useTranslation } from "@/shared/lib/hooks"
import type { MessageActions } from "@/pages/session/model/types/message-bubble.types"

const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window

/** Reply, read aloud and copy for the feed's messages; one message reads at a time. */
export function useMessageActions(onReply?: (message: HistoryMessage) => void) {
  const { language } = useTranslation()
  const [speaking, setSpeaking] = useState<string | null>(null)
  const [copies, setCopies] = useState(0)

  // Leaving the feed stops reading.
  useEffect(() => () => void (canSpeak() && speechSynthesis.cancel()), [])

  const reply = useStableCallback((message: HistoryMessage) => onReply?.(message))
  const copy = useStableCallback((text: string) => void navigator.clipboard?.writeText(text).then(() => setCopies((count) => count + 1)))

  const speak = useStableCallback((message: HistoryMessage) => {
    speechSynthesis.cancel()

    if (speaking === message.id) return setSpeaking(null)
    const utterance = new SpeechSynthesisUtterance(message.text)

    utterance.lang = language
    utterance.onend = utterance.onerror = () => setSpeaking((current) => (current === message.id ? null : current))
    setSpeaking(message.id)
    speechSynthesis.speak(utterance)
  })

  const actions = useMemo<MessageActions>(() => ({ speaking, canSpeak: canSpeak(), reply, copy, speak }), [speaking, reply, copy, speak])

  return { actions, copies }
}
