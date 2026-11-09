import type { ClipboardEvent, DragEvent } from "react"
import type { CommandController } from "./use-command"

export function useComposerAttachments(controller: CommandController, enabled: boolean) {
  function onDragOver(event: DragEvent<HTMLFormElement>) {
    if (enabled) event.preventDefault()
  }

  function onDrop(event: DragEvent<HTMLFormElement>) {
    if (!enabled) return
    event.preventDefault()
    controller.attachments.add(Array.from(event.dataTransfer.files))
  }

  function onPaste(event: ClipboardEvent<HTMLFormElement>) {
    if (!enabled) return
    // Any pasted file attaches, like a dropped one; a paste without files stays text.
    const files = Array.from(event.clipboardData?.files ?? [])

    if (files.length) {
      event.preventDefault()
      controller.attachments.add(files)
    }
  }

  return { onDragOver, onDrop, onPaste }
}
