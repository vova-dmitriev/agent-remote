import { useTranslation } from "@/shared/lib/hooks"
import { Toast } from "@/shared/ui/toast"
import { SESSION_FEED_IDS } from "@/pages/session/config/test-ids"

/** "Message copied", shown again by each copy. */
export function CopiedToast({ copies }: { copies: number }) {
  const { t } = useTranslation()

  if (!copies) return null

  return (
    <Toast show={String(copies)} testId={SESSION_FEED_IDS.copied}>
      {t("messageCopied")}
    </Toast>
  )
}
