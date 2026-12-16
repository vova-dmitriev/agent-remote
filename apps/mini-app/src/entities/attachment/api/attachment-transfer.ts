import { ErrorCode, HttpStatus, attachmentSchema, type AttachmentDescriptor } from "@protocol"
import { fetchResponse, responseError, type AttachmentAccess } from "@/shared/api"

export class AttachmentTransfer implements AttachmentAccess {
  constructor(
    private credentials: () => { origin: string; token: string },
    private requests: Set<AbortController>,
  ) {}

  private path(sessionId: string) {
    return "/sessions/" + encodeURIComponent(sessionId) + "/attachments"
  }

  download(sessionId: string, attachmentId: string, signal: AbortSignal) {
    return this.fetch(this.path(sessionId) + "/" + encodeURIComponent(attachmentId), {}, signal, (response) => response.blob())
  }

  /** The text the relay's recogniser heard in a recording; the relay keeps no audio. */
  transcribe(audio: Blob, signal: AbortSignal) {
    const init = { method: "POST", body: audio, headers: { "content-type": audio.type } }

    return this.fetch("/transcriptions", init, signal, async (response) => {
      const body: unknown = await response.json()

      if (!body || typeof body !== "object" || !("text" in body) || typeof body.text !== "string") throw new Error(ErrorCode.INVALID_FRAME)

      return body.text
    })
  }

  /** A request with the owner's token that logout and the caller's signal both cancel. */
  private async fetch<T>(path: string, init: RequestInit, signal: AbortSignal, read: (response: Response) => Promise<T>) {
    const { origin, token } = this.credentials()
    const controller = new AbortController()
    const abort = () => controller.abort()

    this.requests.add(controller)
    signal.addEventListener("abort", abort, { once: true })
    if (signal.aborted) controller.abort()

    try {
      const headers = { ...init.headers, authorization: `Bearer ${token}` }
      const response = await fetchResponse(origin + path, { ...init, headers, signal: controller.signal })

      if (!response.ok) throw await responseError(response)

      return await read(response)
    } finally {
      signal.removeEventListener("abort", abort)
      this.requests.delete(controller)
    }
  }

  upload(sessionId: string, generation: string, file: File, uploadId: string, signal: AbortSignal, progress: (value: number) => void) {
    const { origin, token } = this.credentials()
    const controller = new AbortController()
    const xhr = new XMLHttpRequest()
    const abort = () => xhr.abort()
    const cancel = () => controller.abort()

    this.requests.add(controller)
    signal.addEventListener("abort", cancel, { once: true })
    controller.signal.addEventListener("abort", abort, { once: true })

    return new Promise<AttachmentDescriptor>((resolve, reject) => {
      xhr.open("POST", origin + this.path(sessionId))
      xhr.timeout = 60000
      xhr.setRequestHeader("authorization", `Bearer ${token}`)
      xhr.setRequestHeader("content-type", file.type || "application/octet-stream")
      xhr.setRequestHeader("x-upload-id", uploadId)
      xhr.setRequestHeader("x-file-name", encodeURIComponent(file.name))
      xhr.setRequestHeader("x-session-generation", generation)

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) progress(Math.min(99, Math.round((event.loaded / event.total) * 100)))
      }

      xhr.onload = () => {
        try {
          const body: unknown = JSON.parse(xhr.responseText)

          if (xhr.status < HttpStatus.Ok || xhr.status >= HttpStatus.MultipleChoices) {
            const code = body && typeof body === "object" && "code" in body ? String(body.code) : ErrorCode.ATTACHMENT_UPLOAD_FAILED

            reject(new Error(code))
          } else resolve(attachmentSchema.parse(body))
        } catch {
          reject(new Error(ErrorCode.ATTACHMENT_UPLOAD_FAILED))
        }
      }

      xhr.onerror = () => reject(new Error(ErrorCode.NETWORK_UNAVAILABLE))
      xhr.ontimeout = () => reject(new Error(ErrorCode.REQUEST_TIMEOUT))
      xhr.onabort = () => reject(new Error(ErrorCode.ATTACHMENT_CANCELLED))
      if (signal.aborted) reject(new Error(ErrorCode.ATTACHMENT_CANCELLED))
      else xhr.send(file)
    }).finally(() => {
      signal.removeEventListener("abort", cancel)
      controller.signal.removeEventListener("abort", abort)
      this.requests.delete(controller)
    })
  }
}
