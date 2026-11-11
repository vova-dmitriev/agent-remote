import { useLayoutEffect, type ReactNode } from "react"
import { useTranslation } from "@/shared/lib/hooks"
import { Textarea } from "@/shared/ui/textarea"
import { cn } from "@/shared/lib/utils"
import { composerState } from "@/features/send-command/lib/composer-state"
import type { SessionComposerProps } from "@/features/send-command/ui/types"
import { COMMAND_IDS } from "@/features/send-command/config/test-ids"
import { AttachmentPicker } from "../attachments/attachment-picker"
import { SkillsMenu } from "../slash/skills-menu"
import { SendButton } from "./send-button"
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
        <Textarea
          id="prompt"
          ref={slash.input}
          aria-autocomplete={slash.open ? "list" : undefined}
          aria-controls={slash.open ? slash.listId : undefined}
          aria-activedescendant={slash.open && slash.items.length ? `${slash.listId}-${slash.active}` : undefined}
          className={cn(promptClass, session.capabilities.attachments && promptWithAttachmentsClass)}
          data-testid={COMMAND_IDS.prompt}
          value={prompt}
          onChange={(event) => slash.change(event.target.value, event.target.selectionStart)}
          onSelect={(event) => slash.position(event.currentTarget.selectionStart)}
          onFocus={(event) => slash.focus(event.target.selectionStart)}
          onBlur={slash.dismiss}
          placeholder={t(state.promptDisabled ? "composerUnavailable" : "composerPlaceholder")}
          disabled={state.promptDisabled}
          onKeyDown={(event) => {
            if (slash.onKeyDown(event)) return
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229) return
            event.preventDefault()
            if (!event.repeat && !state.sendDisabled) event.currentTarget.form?.requestSubmit()
          }}
          rows={1}
        />
        {voice}
        <SendButton disabled={state.sendDisabled} />
      </div>
    </div>
  )
}

const promptFrameClass =
  "flex items-end gap-[4px] rounded-[28px] border border-input bg-surface py-[6px] pr-[6px] shadow-xs transition-[color,box-shadow] focus-within:ring-[3px] focus-within:ring-ring/50 short:py-[6px]"

const promptClass =
  "my-[8px] max-h-[144px] min-h-[24px] flex-1 resize-none overflow-y-auto rounded-none border-0 bg-transparent p-0 pl-[16px] text-[16px] leading-[24px] shadow-none focus-visible:ring-0 disabled:overflow-hidden short:max-h-[60px] short:min-h-[20px] short:my-[3px] short:pl-[12px] short:leading-[20px]"

const promptWithAttachmentsClass = "pl-[48px] short:pl-[40px]"
