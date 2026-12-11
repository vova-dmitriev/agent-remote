import { ExternalLink, X } from "lucide-react"
import { formatHours } from "@/widgets/ticket-board/lib/ticket-view"
import { feedbackText } from "@/shared/lib/i18n"
import { useTranslation } from "@/shared/lib/hooks"
import { Button } from "@/shared/ui/button"
import { Modal } from "@/shared/ui/modal"
import { Skeleton } from "@/shared/ui/skeleton"
import { TICKET_CARD_IDS } from "@/widgets/ticket-board/config/test-ids"
import { browseUrl } from "@/widgets/ticket-board/lib/open-attachment"
import { TicketChats } from "./ticket-chats"
import { TicketComments } from "./ticket-comments"
import { TicketFiles } from "./ticket-files"
import type { TicketCardProps } from "./ticket-card.types"

const headingClass = "pt-[12px] pb-[4px] text-[12px] text-muted-foreground uppercase"

/** One ticket over the board: status, time, its chats, attachments and comments. */
export function TicketCard(props: TicketCardProps) {
  const { summary, issue, loading, error, url, opening, attachmentError, onAttachment, onOpenSession, onClose, startWork } = props
  const { t } = useTranslation()
  const shown = issue ?? summary

  if (!shown) return null
  const jira = browseUrl(url, shown.key)

  return (
    <Modal open title={`${shown.key} · ${shown.summary}`} onClose={onClose} testId={TICKET_CARD_IDS.root}>
      <div className="max-h-[70dvh] overflow-y-auto">
        <div className="flex flex-wrap items-center gap-[8px] pt-[8px] text-[12px] text-muted-foreground">
          <span className="rounded-full bg-muted px-[6px] py-[1px] text-foreground" data-testid={TICKET_CARD_IDS.status}>
            {shown.status}
          </span>
          <span>{shown.assignee ?? t("ticketUnassigned")}</span>
          <span className="tabular-nums" title={t("ticketTime")}>
            {formatHours(shown.timeSpent)} / {formatHours(shown.estimate)}
          </span>
          <a
            href={jira}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto flex items-center gap-[4px] text-primary"
            data-testid={TICKET_CARD_IDS.jira}
          >
            {t("ticketOpenInJira")}
            <ExternalLink aria-hidden="true" size={12} />
          </a>
        </div>
        <h3 className={headingClass}>{t("ticketChatsTitle")}</h3>
        <TicketChats sessions={shown.sessions} onOpen={onOpenSession} />
        {!shown.sessions.length && startWork ? <div className="pt-[8px]">{startWork}</div> : null}
        {error ? (
          <p className="pt-[12px] text-[13px]" data-testid={TICKET_CARD_IDS.failed}>
            {feedbackText(error, t)}
          </p>
        ) : null}
        {loading ? <Skeleton className="mt-[12px] h-[80px] rounded-[8px]" data-testid={TICKET_CARD_IDS.loading} /> : null}
        {issue?.attachments.length ? (
          <>
            <h3 className={headingClass}>{t("ticketFilesTitle")}</h3>
            <TicketFiles attachments={issue.attachments} jiraUrl={jira} opening={opening} onOpen={onAttachment} />
            {attachmentError ? (
              <p className="text-[12px] text-danger" data-testid={TICKET_CARD_IDS.fileError}>
                {feedbackText(attachmentError, t)}
              </p>
            ) : null}
          </>
        ) : null}
        {issue?.comments.length ? (
          <>
            <h3 className={headingClass}>{t("ticketCommentsTitle")}</h3>
            <TicketComments comments={issue.comments} />
          </>
        ) : null}
      </div>
      <div className="flex justify-end pt-[12px]">
        <Button variant="outline" data-testid={TICKET_CARD_IDS.close} onClick={onClose}>
          <X aria-hidden="true" />
          {t("ticketClose")}
        </Button>
      </div>
    </Modal>
  )
}
