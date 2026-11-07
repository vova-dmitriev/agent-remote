import { ChevronRight } from "lucide-react"
import { ProfileStatus } from "@protocol"
import { useTranslation } from "@/shared/lib/hooks"
import { PROFILE_CARD_IDS } from "@/pages/accounts/config/profile/test-ids"
import type { ProfileDetailsProps } from "./profile-details.types"

export function ProfileDetails({ profile, children }: ProfileDetailsProps) {
  const { t } = useTranslation()

  if (!children) return null

  return (
    <details data-testid={PROFILE_CARD_IDS.details} className="group/disclosure border-t border-border pt-2">
      <summary
        data-testid={PROFILE_CARD_IDS.manage}
        className="flex cursor-pointer list-none items-center gap-[4px] [&::-webkit-details-marker]:hidden text-sm text-muted-foreground"
      >
        <ChevronRight
          size={16}
          strokeWidth={1.5}
          className="shrink-0 transition-transform group-open/disclosure:rotate-90"
          aria-hidden="true"
        />
        {t("accountsManage")}
      </summary>
      <div className="grid gap-3 pt-3">
        {profile.identity?.workspaceRef ? <p className="break-all text-sm text-muted-foreground">{profile.identity.workspaceRef}</p> : null}
        {profile.status === ProfileStatus.Ready ? <p className="text-sm text-muted-foreground">{t("accountsQuotaUnknown")}</p> : null}
        {children}
      </div>
    </details>
  )
}
