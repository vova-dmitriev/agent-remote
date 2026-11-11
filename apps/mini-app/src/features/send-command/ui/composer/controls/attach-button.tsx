import { useRef } from "react"
import { Plus } from "lucide-react"
import { useTranslation } from "@/shared/lib/hooks"
import { Button } from "@/shared/ui/button"
import { UPLOAD_IDS } from "@/features/send-command/ui/attachments/test-ids"
import type { AttachmentPickerProps } from "@/features/send-command/ui/attachments/types"
import { promptControlClass } from "./control-class"

/** The prompt's "+": picks files for the draft. */
export function AttachButton({ model, disabled }: AttachmentPickerProps) {
  const input = useRef<HTMLInputElement>(null)
  const { t } = useTranslation()

  return (
    <>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        data-testid={UPLOAD_IDS.input}
        disabled={disabled}
        onChange={(event) => {
          model.add(Array.from(event.target.files ?? []))
          event.target.value = ""
        }}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={promptControlClass}
        data-testid={UPLOAD_IDS.select}
        disabled={disabled}
        aria-label={t("attachmentSelect")}
        onClick={() => input.current?.click()}
      >
        <Plus aria-hidden="true" size={20} />
      </Button>
    </>
  )
}
