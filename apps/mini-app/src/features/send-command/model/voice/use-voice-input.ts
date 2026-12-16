import { useEffect, useRef, useState } from "react"
import { ErrorCode } from "@protocol"
import { useStableCallback } from "@/shared/lib/hooks"
import { useRuntime } from "@/shared/lib/runtime"
import { MAX_VOICE_SECONDS, pickMimeType } from "@/features/send-command/lib/voice"

export const VoiceState = { Idle: "idle", Opening: "opening", Recording: "recording", Transcribing: "transcribing" } as const
export type VoiceState = (typeof VoiceState)[keyof typeof VoiceState]

/**
 * Records the microphone, sends the recording to the relay's recogniser and hands back the text. Leaving (unmount,
 * another session) stops the microphone and drops the recording and the request.
 */
export function useVoiceInput(onText: (text: string) => void) {
  const runtime = useRuntime()
  const [state, setState] = useState<VoiceState>(VoiceState.Idle)
  const [seconds, setSeconds] = useState(0)
  /** An error code or a DOMException name (NotAllowedError), shown through the feedback texts. */
  const [error, setError] = useState("")
  const live = useRef<{ recorder: MediaRecorder; stream: MediaStream; chunks: Blob[] } | null>(null)
  const request = useRef<AbortController | null>(null)
  /** Counts microphone openings; a cancel moves it on, so an opening that finishes after it closes what it got. */
  const opening = useRef(0)

  const release = () => {
    live.current?.stream.getTracks().forEach((track) => track.stop())
    live.current = null
  }

  const finish = useStableCallback(async (audio: Blob) => {
    const attachments = runtime.current()?.client.attachments
    const controller = new AbortController()

    request.current = controller
    setState(VoiceState.Transcribing)

    try {
      if (!attachments?.transcribe) throw new Error(ErrorCode.TRANSCRIPTION_UNAVAILABLE)
      onText(await attachments.transcribe(audio, controller.signal))
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : ErrorCode.TRANSCRIPTION_FAILED)
    } finally {
      if (request.current === controller) setState(VoiceState.Idle)
    }
  })

  const start = useStableCallback(async () => {
    // One microphone at a time: a tap while it opens, records or transcribes starts nothing.
    if (state !== VoiceState.Idle) return
    const attempt = ++opening.current
    let stream: MediaStream | undefined

    setError("")
    setState(VoiceState.Opening)

    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })

      if (attempt !== opening.current) {
        stream.getTracks().forEach((track) => track.stop())

        return
      }

      const mimeType = pickMimeType((type) => MediaRecorder.isTypeSupported(type))
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      const recording = { recorder, stream, chunks: [] as Blob[] }

      recorder.ondataavailable = (event) => void (event.data.size && recording.chunks.push(event.data))

      recorder.onstop = () => {
        const kept = live.current === recording

        release()
        if (kept) void finish(new Blob(recording.chunks, { type: recorder.mimeType }))
      }

      live.current = recording
      recorder.start()
      setSeconds(0)
      setState(VoiceState.Recording)
    } catch (failure) {
      stream?.getTracks().forEach((track) => track.stop())
      if (attempt !== opening.current) return
      setState(VoiceState.Idle)
      setError(failure instanceof Error ? failure.name : ErrorCode.TRANSCRIPTION_UNAVAILABLE)
    }
  })

  const stop = useStableCallback(() => live.current?.recorder.stop())

  const cancel = useStableCallback(() => {
    const recording = live.current

    opening.current += 1

    release()
    recording?.recorder.stop()
    request.current?.abort()
    request.current = null
    setState(VoiceState.Idle)
  })

  useEffect(() => cancel, [cancel])

  // The timer, and the stop once the recording reaches its limit.
  useEffect(() => {
    if (state !== VoiceState.Recording) return
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000)

    return () => clearInterval(timer)
  }, [state])

  useEffect(() => {
    if (seconds >= MAX_VOICE_SECONDS) stop()
  }, [seconds, stop])

  return { state, seconds, error, start, stop, cancel }
}
