import { LoaderCircle, Mic, Square } from "lucide-react"
import { useTranslation } from "@/shared/lib/hooks"
import { feedbackText } from "@/shared/lib/i18n"
import { Button } from "@/shared/ui/button"
import { Toast } from "@/shared/ui/toast"
import { cn } from "@/shared/lib/utils"
import { COMMAND_IDS } from "@/features/send-command/config/test-ids"
import { promptControlClass } from "@/features/send-command/ui/composer/controls/control-class"
import { voiceSupported } from "@/features/send-command/lib/voice"
import { VoiceState, useVoiceInput } from "@/features/send-command/model/voice/use-voice-input"

interface VoiceButtonProps {
  onText: (text: string) => void
  disabled: boolean
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`

/** The composer's microphone: press to dictate, press again to stop; the text lands in the draft. */
export function VoiceButton({ onText, disabled }: VoiceButtonProps) {
  const { t } = useTranslation()
  const voice = useVoiceInput(onText)
  const recording = voice.state === VoiceState.Recording
  const transcribing = voice.state === VoiceState.Transcribing || voice.state === VoiceState.Opening

  if (!voiceSupported(window)) return null

  return (
    <>
      {recording ? (
        <span
          className="font-mono text-[13px] leading-[40px] text-error-foreground tabular-nums short:leading-[32px]"
          data-testid={COMMAND_IDS.voiceTimer}
        >
          {clock(voice.seconds)}
        </span>
      ) : null}
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={cn(promptControlClass, recording && "bg-error text-error-foreground hover:bg-error")}
        aria-label={t(recording ? "voiceStop" : transcribing ? "voiceTranscribing" : "voiceStart")}
        aria-pressed={recording}
        data-testid={COMMAND_IDS.voice}
        data-state={voice.state}
        disabled={transcribing || (disabled && !recording)}
        onClick={() => void (recording ? voice.stop() : voice.start())}
      >
        {recording ? (
          <Square aria-hidden="true" size={16} />
        ) : transcribing ? (
          <LoaderCircle aria-hidden="true" size={20} className="animate-spin" />
        ) : (
          <Mic aria-hidden="true" size={20} />
        )}
      </Button>
      {voice.error ? (
        <Toast show={voice.error} testId={COMMAND_IDS.voiceError}>
          {feedbackText(voice.error, t)}
        </Toast>
      ) : null}
    </>
  )
}
