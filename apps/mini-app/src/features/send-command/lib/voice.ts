/** Recording containers in order of preference: Opus in WebM (Chrome, Android), then AAC in MP4 (Safari, iOS). */
const VOICE_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"] as const

/** The longest recording; it stops by itself after this. */
export const MAX_VOICE_SECONDS = 120

export const pickMimeType = (isSupported: (type: string) => boolean) => VOICE_TYPES.find((type) => isSupported(type))

/** The draft with recognised text after it, one space or the draft's own line break between them. */
export function appendTranscript(draft: string, text: string) {
  const heard = text.trim()

  if (!heard) return draft
  if (!draft || /\s$/u.test(draft)) return draft + heard

  return draft + " " + heard
}

/** Whether this page can record the microphone at all; Telegram's WebViews may lack either part. */
export const voiceSupported = (view: Window) =>
  typeof view.navigator.mediaDevices?.getUserMedia === "function" &&
  typeof (view as { MediaRecorder?: unknown }).MediaRecorder === "function"
