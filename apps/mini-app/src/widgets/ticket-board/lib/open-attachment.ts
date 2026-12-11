import type { JiraAttachment } from "@protocol"

/** Hands an attachment read from Jira to the browser as a download; the object URL lives only as long as the click. */
export function openAttachment(attachment: JiraAttachment) {
  const bytes = Uint8Array.from(atob(attachment.data), (character) => character.charCodeAt(0))
  const url = URL.createObjectURL(new Blob([bytes], { type: attachment.mimeType || "application/octet-stream" }))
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
