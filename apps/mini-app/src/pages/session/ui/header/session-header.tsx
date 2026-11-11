import { useState } from "react"
import { X } from "lucide-react"
import { ConnectionStatus, DeviceStatus } from "@protocol"
import { SessionAvailability, sourceNames, sessionStatusLabel, sessionTitle, sourceTextClass } from "@/entities/session"
import { SessionTitle } from "@/features/rename-session"
import { InterruptButton } from "@/features/send-command"
import { ModelButton, ModelDialog } from "@/features/switch-model"
import { useTranslation } from "@/shared/lib/hooks"
import { Button } from "@/shared/ui/button"
import { cn } from "@/shared/lib/utils"
import { SESSION_PAGE_IDS } from "@/pages/session/config/test-ids"
import type { SessionHeaderProps } from "../session-page.types"
import { SessionRulesBadge } from "../rules/session-rules-badge"
import { ChatSearchButton } from "../search/chat-search-button"
import { SessionMenu } from "./session-menu"
import { sessionModels } from "./session-models"

/** The session's pill (title, search, rules, status, "…" menu) and its round model, Panic and close buttons. */
export function SessionHeader({
  session,
  state,
  observed,
  controller,
  rename,
  remove,
  switchModel,
  showBack,
  onBack,
  onSearch,
  onOpenRules,
  onOpenUsage,
}: SessionHeaderProps) {
  const { t } = useTranslation()
  // The model dialog outlives the closed "…" menu, and the brain button opens it too.
  const [choosing, setChoosing] = useState(false)
  const deviceStatus = state.snapshot?.deviceStatus ?? DeviceStatus.Offline
  const choice = switchModel ? sessionModels(session, state) : null

  return (
    <div className="flex items-center gap-[8px] pt-[8px] short:pt-[4px]">
      <div
        className="flex h-[48px] min-w-0 flex-1 items-center gap-[2px] rounded-full bg-surface pr-[4px] pl-[18px] shadow-xs"
        data-testid={SESSION_PAGE_IDS.pill}
      >
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[15px] leading-[20px] font-semibold" data-testid={SESSION_PAGE_IDS.title}>
            {rename ? (
              <SessionTitle
                key={session.id + ":" + session.generation}
                title={sessionTitle(session, 16) ?? t("selectedChat")}
                controller={rename}
                disabled={state.connection !== ConnectionStatus.Online}
              />
            ) : (
              (sessionTitle(session, 16) ?? t("selectedChat"))
            )}
          </h1>
          <p className={cn(sourceTextClass, "truncate text-[11px] leading-[14px]")}>
            {t(sourceNames[session.target.kind])} ·{" "}
            <span className="text-muted-foreground" data-testid={SESSION_PAGE_IDS.status}>
              {t(sessionStatusLabel(session, observed))}
            </span>
          </p>
        </div>
        <ChatSearchButton onOpen={onSearch} />
        <SessionRulesBadge session={session} state={state} onOpen={onOpenRules} />
        <SessionAvailability key={session.id + ":availability:" + session.generation} available={observed} session={session} />
        <SessionMenu
          key={session.id + ":" + session.generation}
          session={session}
          state={state}
          controller={controller}
          switchModel={switchModel}
          remove={remove}
          onRemoved={onBack}
          onOpenUsage={onOpenUsage}
          onChooseModel={() => setChoosing(true)}
        />
      </div>
      {choice ? <ModelButton onOpen={() => setChoosing(true)} disabled={choice.disabled} /> : null}
      <InterruptButton session={session} controller={controller} connection={state.connection} deviceStatus={deviceStatus} />
      {showBack ? (
        <Button
          variant="ghost"
          size="icon"
          className="size-[44px] flex-none rounded-full bg-surface text-foreground shadow-xs hover:bg-surface"
          data-testid={SESSION_PAGE_IDS.back}
          aria-label={t("allSessions")}
          onClick={onBack}
        >
          <X aria-hidden="true" size={20} />
        </Button>
      ) : null}
      {choice && switchModel ? (
        <ModelDialog
          open={choosing}
          onClose={() => setChoosing(false)}
          session={session}
          models={choice.models}
          controller={switchModel}
          disabled={choice.disabled}
        />
      ) : null}
    </div>
  )
}
