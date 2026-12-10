import { useLayoutEffect, useState, type ReactNode } from "react"
import { CommandActionType } from "@protocol"
import { useTranslation } from "@/shared/lib/hooks"
import { Textarea } from "@/shared/ui/textarea"
import { composerState } from "@/features/send-command/lib/composer-state"
import type { SessionComposerProps } from "@/features/send-command/ui/types"
import { COMMAND_IDS } from "@/features/send-command/config/test-ids"
import { AttachmentPicker } from "../attachments/attachment-picker"
import { SkillsMenu } from "../slash/skills-menu"
import { SendButton } from "./controls/send-button"
import { StopButton } from "./controls/stop-button"
import { AttachButton } from "./controls/attach-button"
import { useSlashSkills } from "@/features/send-command/model/slash/use-slash-skills"

export interface ComposerPromptProps {
  controller: SessionComposerProps["controller"]
  session: SessionComposerProps["session"]
  state: ReturnType<typeof composerState>
  prompt: string
  slash: ReturnType<typeof useSlashSkills>
  t: ReturnType<typeof useTranslation>["t"]
  /** The voice input button, before Send. */
  voice?: ReactNode
}

export function ComposerPrompt({ controller, session, state, prompt, slash, t, voice }: ComposerPromptProps) {
  const input = slash.input
  const [focused, setFocused] = useState(false)
  // While the agent works, Stop stands in for Send unless the owner is typing a prompt or has attached files.
  const stop = state.interruptible && !(focused && state.hasText) && !state.hasAttachments

  // The prompt grows with its lines up to its max height, then scrolls. CSS field-sizing does this only in newer
  // WebKit (Telegram on macOS and iOS), so the height follows the content here.
  useLayoutEffect(() => {
    const node = input.current

    if (!node) return
    node.style.height = "auto"
    node.style.height = `${node.scrollHeight}px`
  }, [input, prompt])

  return (
    <div className="relative">
      {slash.open ? <SkillsMenu {...slash} /> : null}
      {session.capabilities.attachments ? <AttachmentPicker model={controller.attachments} disabled={state.attachmentDisabled} /> : null}
      <div className={promptFrameClass} data-testid={COMMAND_IDS.promptFrame}>
        {session.capabilities.attachments ? <AttachButton model={controller.attachments} disabled={state.attachmentDisabled} /> : null}
        <Textarea
          id="prompt"
          ref={slash.input}
          aria-autocomplete={slash.open ? "list" : undefined}
          aria-controls={slash.open ? slash.listId : undefined}
          aria-activedescendant={slash.open && slash.items.length ? `${slash.listId}-${slash.active}` : undefined}
          className={promptClass}
          data-testid={COMMAND_IDS.prompt}
          value={prompt}
          onChange={(event) => slash.change(event.target.value, event.target.selectionStart)}
          onSelect={(event) => slash.position(event.currentTarget.selectionStart)}
          onFocus={(event) => {
            setFocused(true)
            slash.focus(event.target.selectionStart)
          }}
          onBlur={() => {
            setFocused(false)
            slash.dismiss()
          }}
          placeholder={t(state.promptDisabled ? "composerUnavailable" : "composerPlaceholder")}
          // A disabled field loses focus and closes the phone keyboard; while the owner types through a brief outage it
          // stays editable and only Send waits.
          disabled={state.promptDisabled && !focused}
          onKeyDown={(event) => {
            if (slash.onKeyDown(event)) return
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229) return
            event.preventDefault()
            if (!event.repeat && !state.sendDisabled) event.currentTarget.form?.requestSubmit()
          }}
          rows={1}
        />
        {voice}
        {stop ? (
          <StopButton disabled={state.interruptDisabled} onStop={() => void controller.action({ type: CommandActionType.Interrupt })} />
        ) : (
          <SendButton disabled={state.sendDisabled} />
        )}
      </div>
    </div>
  )
}

// Every control in the row is 32px and the one-line prompt is 32px too, so they share a centre; a growing prompt
// keeps the controls at the bottom. One size on every screen: an opening keyboard must not resize the row.
const promptFrameClass =
  "flex items-end gap-[2px] rounded-[28px] border border-input bg-surface p-[4px] shadow-xs transition-[color,box-shadow] focus-within:ring-[3px] focus-within:ring-ring/50"

const promptClass =
  "max-h-[152px] min-h-[32px] flex-1 resize-none overflow-y-auto rounded-none border-0 bg-transparent px-[6px] py-[4px] text-[16px] leading-[24px] shadow-none focus-visible:ring-0 disabled:overflow-hidden short:max-h-[56px]"
