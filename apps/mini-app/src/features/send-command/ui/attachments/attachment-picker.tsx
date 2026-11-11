import { feedbackText } from "@/shared/lib/i18n"
import { useTranslation } from "@/shared/lib/hooks"
import { PendingAttachmentChip } from "./pending-attachment"
import { UPLOAD_IDS } from "./test-ids"
import type { AttachmentPickerProps } from "./types"

/** The draft's pending attachments and upload error, over the prompt; the "+" lives in the prompt row. */
export function AttachmentPicker({ model, disabled }: AttachmentPickerProps) {
  const { t } = useTranslation()

  return (
    <div className="contents" data-testid={UPLOAD_IDS.root}>
      {model.items.length ? (
        <div className="mb-[8px] flex max-h-[104px] min-w-0 gap-[8px] overflow-x-auto">
          {model.items.map((item) => (
            <PendingAttachmentChip
              key={item.id}
              item={item}
              disabled={disabled}
              remove={() => model.remove(item.id)}
              retry={() => model.retry(item.id)}
            />
          ))}
        </div>
      ) : null}
      {model.error ? (
        <p className="mb-[8px] basis-full text-[12px]" role="alert" data-testid={UPLOAD_IDS.error}>
          {feedbackText(model.error, t)}
        </p>
      ) : null}
    </div>
  )
}
