import type { JiraAttachment } from "@protocol"

const INERT_TYPE = "application/octet-stream"

/**
 * The file's bytes as an inert download. A blob URL shares the app's origin, so Jira's claimed type (it could say
 * text/html or image/svg+xml) is never trusted: a WebView that opens the blob instead of saving it shows only bytes.
 */
export function attachmentBlob(attachment: JiraAttachment) {
  return new Blob([Uint8Array.from(atob(attachment.data), (character) => character.charCodeAt(0))], { type: INERT_TYPE })
}

/** Hands an attachment read from Jira to the browser as a download; the object URL lives only as long as the click. */
export function openAttachment(attachment: JiraAttachment) {
  const url = URL.createObjectURL(attachmentBlob(attachment))
  const link = document.createElement("a")

  link.href = url
  link.download = attachment.filename
  link.rel = "noopener"
  link.click()
  // The click starts the download synchronously; revoking on the next task keeps the URL alive for it.
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

/** Jira's own page of an issue. */
export const browseUrl = (base: string, key: string) => `${base}/browse/${encodeURIComponent(key)}`
