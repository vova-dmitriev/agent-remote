import type { AttachmentDescriptor } from "@protocol"

export interface AttachmentAccess {
  download: (sessionId: string, attachmentId: string, signal: AbortSignal) => Promise<Blob>
  upload: (
    sessionId: string,
    generation: string,
    file: File,
    uploadId: string,
    signal: AbortSignal,
    progress: (value: number) => void,
  ) => Promise<AttachmentDescriptor>
  /** Speech to text for voice input; absent where the host has no recogniser (the desktop app). */
  transcribe?: (audio: Blob, signal: AbortSignal) => Promise<string>
}
