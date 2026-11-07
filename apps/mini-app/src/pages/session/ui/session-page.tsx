import { ArrowLeft } from "lucide-react"
import { StatusConfidence, HistoryStatus, ConnectionStatus, DeviceStatus } from "@protocol"
import {
  SessionTab,
  SessionChanges,
  SessionAvailability,
  sourceNames,
  sessionStatusLabel,
  sessionTitle,
  agentName,
  sourceTextClass,
} from "@/entities/session"
import { useTranslation } from "@/shared/lib/hooks"
import { ResumeSession } from "@/features/create-session"
import { SessionTitle } from "@/features/rename-session"
import { RateLimits, providerLimits, usageProvider } from "@/entities/usage"
import { Button } from "@/shared/ui/button"
import { LocalPathProvider } from "@/shared/ui/markdown"
import { cn } from "@/shared/lib/utils"
import { formatMoment } from "@/shared/lib/time"
import { SessionActivity } from "./activity/session-activity"
import { sessionObserved } from "../lib/session-availability"
import { SubagentPanel } from "./subagents/subagent-panel"
import { UserInputRequests } from "./questions/requests/user-input-requests"
import { SessionPermissions } from "./permission-card/session-permissions"
import { SessionFeed } from "./session-feed/session-feed"
import { SessionRulesBadge } from "./rules/session-rules-badge"
import { SessionNotices } from "./header/session-notices"
import { SessionMenu } from "./header/session-menu"
import { ChatSearchButton } from "./search/chat-search-button"
import { SESSION_PAGE_IDS } from "../config/test-ids"
import { useFeedSources } from "../model/history/use-feed-sources"
import { ChatSearch } from "./search/chat-search"
import { SessionInput } from "./session-input"
import type { SessionPageProps } from "./session-page.types"

export function SessionPage({
  session,
  state,
  messages,
  historyStatus = HistoryStatus.Ready,
  readingScope,
  onHistoryPage,
  onHistoryAround,
  tab,
  setTab,
  onBack,
  showBack = true,
  controller,
  rename,
  remove,
  switchModel,
  onOpenSubagent,
  onOpenFile,
  onOpenRules,
  onOpenUsage,
  onResume,
}: SessionPageProps) {
  const { t, language } = useTranslation()
  const observed = sessionObserved(state, session)
  const { feed, outline, around, search } = useFeedSources(session, messages, onHistoryAround)
  const deviceStatus = state.snapshot?.deviceStatus ?? DeviceStatus.Offline

  return (
    // A local image the agent names in a message opens in the file view, read from the session's device.
    <LocalPathProvider value={onOpenFile}>
      <section className="session:flex session:min-h-0 session:flex-1 session:flex-col" data-testid={SESSION_PAGE_IDS.root}>
        <div className="session:flex session:items-center session:gap-[8px] session:pt-[8px] session:short:pt-[4px]">
          {showBack ? (
            <Button
              variant="ghost"
              size="icon"
              className="mt-[4px] mb-[24px] session:m-0 session:size-[32px] session:flex-none session:p-0"
              data-testid={SESSION_PAGE_IDS.back}
              aria-label={t("allSessions")}
              onClick={onBack}
            >
              <ArrowLeft aria-hidden="true" size={20} />
            </Button>
          ) : null}
          <div className="flex items-center justify-between gap-[16px] phone:items-start session:min-w-0 session:flex-1 session:items-center session:gap-[8px]">
            <div className="min-w-0">
              <h1 className={titleClass} data-testid={SESSION_PAGE_IDS.title}>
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
              {/* One line: the header's controls keep their room on a narrow phone. */}
              <p className={cn(sourceTextClass, "truncate")}>
                {t(sourceNames[session.target.kind])} ·{" "}
                <span className="text-[12px] text-muted-foreground session:p-0 session:text-[11px]" data-testid={SESSION_PAGE_IDS.status}>
                  {t(sessionStatusLabel(session, observed))}
                </span>
              </p>
            </div>
          </div>
          <ChatSearchButton onOpen={search.show} />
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
          />
        </div>
        {/* The plan limits sit at the right of the status line, so the header leaves the title its room. */}
        <div className="mt-[16px] flex items-center gap-[8px] session:mt-[4px] session:flex-none">
          <p className="min-w-0 flex-1 text-[11px] text-muted-foreground session:text-[11px] session:short:hidden">
            {t("updatedAt", { time: formatMoment(session.lastEventAt, language) })} ·{" "}
            {t(session.statusConfidence === StatusConfidence.Inferred ? "inferredStatus" : "observedStatus")}
          </p>
          <RateLimits
            limits={providerLimits(state.snapshot?.rateLimits ?? [], usageProvider(session.target.kind))}
            agent={agentName(session)}
          />
        </div>
        <SessionNotices session={session} remove={remove} switchModel={switchModel} />
        {session.capabilities.terminalSnapshot ? (
          <div className="mt-[28px] flex gap-[24px] border-b border-border session:mt-[4px] session:flex-none session:gap-[20px] session:short:mt-[4px]">
            <Button
              variant="ghost"
              className={cn(tabClass, tab === SessionTab.History && activeTabClass)}
              data-testid={SESSION_PAGE_IDS.history}
              onClick={() => setTab(SessionTab.History)}
            >
              {t("history")}
            </Button>
            <Button
              variant="ghost"
              className={cn(tabClass, tab === SessionTab.Terminal && activeTabClass)}
              data-testid={SESSION_PAGE_IDS.terminal}
              onClick={() => setTab(SessionTab.Terminal)}
            >
              {t("terminal")}
            </Button>
          </div>
        ) : null}
        <SubagentPanel agents={session.subagents ?? []} online={observed} onOpen={onOpenSubagent} />
        {session.changes ? (
          <SessionChanges key={session.id + ":changes:" + session.generation} changes={session.changes} onOpen={onOpenFile} />
        ) : null}
        <ChatSearch open={search.open} session={session} agent={agentName(session)} onPick={search.pick} onClose={search.close} />
        <SessionFeed
          key={session.id + tab}
          focus={search.focus}
          sessionId={session.id}
          readingScope={readingScope}
          onHistoryPage={onHistoryPage}
          outline={outline}
          onHistoryAround={around}
          newestAt={session.lastMessageAt}
          agent={agentName(session)}
          messages={feed}
          historyStatus={historyStatus}
          available={observed}
          tab={tab}
          terminal={state.snapshot?.terminal ?? null}
        />
        <SessionPermissions session={session} state={state} controller={controller} />
        <UserInputRequests session={session} state={state} controller={controller} />
        <SessionActivity session={session} available={observed} />
        <ResumeSession
          session={session}
          online={state.connection === ConnectionStatus.Online && deviceStatus === DeviceStatus.Online}
          onResume={onResume}
        />
        <SessionInput tab={tab} session={session} controller={controller} connection={state.connection} deviceStatus={deviceStatus} />
      </section>
    </LocalPathProvider>
  )
}

const titleClass =
  "mt-[12px] text-[24px] phone:text-[20px] session:mt-0 session:mb-[4px] session:overflow-hidden session:text-[16px] session:text-ellipsis session:whitespace-nowrap session:short:mb-0 session:short:text-[13px]"

const tabClass =
  "border-0 bg-transparent px-0 pt-0 pb-[12px] text-[13px] text-muted-foreground hover:bg-transparent hover:text-muted-foreground dark:hover:bg-transparent session:h-[29px] session:pb-[4px] session:text-[11px] session:short:h-[25px]"

const activeTabClass = "border-b-2 border-primary text-primary hover:text-primary"
