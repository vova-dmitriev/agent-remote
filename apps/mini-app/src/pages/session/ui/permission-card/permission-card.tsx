import { CircleAlert } from "lucide-react"
import { PermissionDecision } from "@protocol"
import { useTranslation } from "@/shared/lib/hooks"
import { ruleLabel } from "@/entities/rule"
import { Button } from "@/shared/ui/button"
import { PERMISSION_IDS } from "@/pages/session/config/test-ids"
import { useCountdown } from "@/pages/session/model/use-countdown"
import { formatCountdown } from "@/shared/lib/time"
import { requestActionClass, requestActionsClass, requestHeadingClass } from "./permission-class"
import { permissionText } from "./permission-text"
import type { PermissionCardProps } from "./types"

export function PermissionCard({ permission, disabled, decide }: PermissionCardProps) {
  const remaining = useCountdown(permission.expiresAt)
  const { t } = useTranslation()

  return (
    <section
      className="my-[12px] rounded-[12px] border border-border border-l-[3px] border-l-warning bg-surface p-[18px] session:my-[8px] session:p-[10px] session:short:my-[4px] session:short:p-[6px]"
      data-testid={PERMISSION_IDS.root}
      data-request-id={permission.requestId}
    >
      <div className={requestHeadingClass}>
        <h2
          className="flex items-center gap-[8px] text-[15px] session:short:text-[12px] session:short:leading-[1.25]"
          data-testid={PERMISSION_IDS.title}
        >
          {permission.rule ? <CircleAlert size={16} strokeWidth={1.5} className="shrink-0 text-warning" aria-hidden="true" /> : null}
          {permission.rule
            ? t("ruleStopTitle", { rule: ruleLabel(permission.rule, t) })
            : t("permissionTitle", { tool: permission.toolName })}
        </h2>
        <span className="font-mono text-[12px] whitespace-nowrap text-muted-foreground tabular-nums" data-testid={PERMISSION_IDS.remaining}>
          {formatCountdown(remaining)}
        </span>
      </div>
      <pre
        className="mt-[8px] max-h-[150px] overflow-auto rounded-[8px] bg-background px-[12px] py-[8px] session:short:px-[8px] session:short:py-[4px] session:short:max-h-[24px] session:short:text-[11px] session:short:leading-[1.2]"
        data-testid={PERMISSION_IDS.input}
      >
        {permissionText(permission)}
      </pre>
      <div className={requestActionsClass}>
        <Button
          variant="outline"
          className={requestActionClass}
          data-testid={PERMISSION_IDS.deny}
          disabled={disabled || !remaining}
          onClick={() => decide(PermissionDecision.Deny)}
        >
          {t(PermissionDecision.Deny)}
        </Button>
        <Button
          className={requestActionClass}
          data-testid={PERMISSION_IDS.allow}
          disabled={disabled || !remaining}
          onClick={() => decide(PermissionDecision.Allow)}
        >
          {t("allowOnce")}
        </Button>
        {permission.rule ? (
          <Button
            variant="outline"
            className={requestActionClass}
            data-testid={PERMISSION_IDS.allowAlways}
            disabled={disabled || !remaining}
            onClick={() => decide(PermissionDecision.AllowAlways)}
          >
            {t("allowAlways")}
          </Button>
        ) : null}
      </div>
    </section>
  )
}
