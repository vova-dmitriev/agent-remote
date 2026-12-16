import { ExternalLink, Paperclip } from "lucide-react"
import { JIRA_ATTACHMENT_INLINE_BYTES } from "@protocol"
import { useTranslation } from "@/shared/lib/hooks"
import { Button } from "@/shared/ui/button"
import { TICKET_CARD_IDS } from "@/widgets/ticket-board/config/test-ids"
import type { TicketFilesProps } from "./ticket-card.types"

const KILOBYTE = 1024

/** The ticket's attachments: small ones download through the Mac, larger ones open in Jira. */
export function TicketFiles({ attachments, jiraUrl, opening, onOpen }: TicketFilesProps) {
  const { t } = useTranslation()

  return (
    <div className="grid gap-[2px]">
      {attachments.map((file) => {
        const size = `${Math.max(1, Math.round(file.size / KILOBYTE))} KB`

        return file.size > JIRA_ATTACHMENT_INLINE_BYTES ? (
          <a
            key={file.id}
            href={jiraUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-[8px] rounded-[8px] px-[8px] py-[6px] text-[14px]"
            data-testid={TICKET_CARD_IDS.file}
            data-attachment-id={file.id}
            data-inline="false"
            title={t("jiraAttachmentTooLarge")}
          >
            <ExternalLink aria-hidden="true" size={14} className="flex-none text-muted-foreground" />
            <span className="truncate">{file.filename}</span>
            <span className="ml-auto flex-none text-[11px] text-muted-foreground">{size}</span>
          </a>
        ) : (
          <Button
            key={file.id}
            variant="ghost"
            className="h-auto justify-start gap-[8px] px-[8px] py-[6px] text-[14px]"
            data-testid={TICKET_CARD_IDS.file}
            data-attachment-id={file.id}
            data-inline="true"
            disabled={opening === file.id}
            onClick={() => onOpen(file.id)}
          >
            <Paperclip aria-hidden="true" size={14} className="flex-none text-muted-foreground" />
            <span className="truncate">{file.filename}</span>
            <span className="ml-auto flex-none text-[11px] text-muted-foreground">{size}</span>
          </Button>
        )
      })}
    </div>
  )
}
