import { StatusConfidence, HistoryStatus, ConnectionStatus, DeviceStatus } from "@protocol"
import { SessionTab, SessionChanges, agentName } from "@/entities/session"
import { useTranslation } from "@/shared/lib/hooks"
import { ResumeSession } from "@/features/create-session"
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
import { SessionNotices } from "./header/session-notices"
import { SessionHeader } from "./header/session-header"
import { SESSION_PAGE_IDS } from "../config/test-ids"
import { useFeedSources } from "../model/history/use-feed-sources"
import { useReply } from "../model/message"
import { ChatSearch } from "./search/chat-search"
import { SessionInput } from "./session-input"
import { SessionChips } from "./composer-chips/session-chips"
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
  switchMode,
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
  const reply = useReply(controller, session.id)

  return (
    // A local image the agent names in a message opens in the file view, read from the session's device.
    <LocalPathProvider value={onOpenFile}>
      <section className="session:flex session:min-h-0 session:flex-1 session:flex-col" data-testid={SESSION_PAGE_IDS.root}>
        <SessionHeader
          session={session}
          state={state}
          observed={observed}
          controller={controller}
          rename={rename}
          remove={remove}
          switchModel={switchModel}
          showBack={showBack}
          onBack={onBack}
          onSearch={search.show}
          onOpenRules={onOpenRules}
          onOpenUsage={onOpenUsage}
        />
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
          onReply={reply}
        />
        <SessionPermissions session={session} state={state} controller={controller} />
        <UserInputRequests session={session} state={state} controller={controller} />
        <SessionActivity session={session} available={observed} />
        <ResumeSession
          session={session}
          online={state.connection === ConnectionStatus.Online && deviceStatus === DeviceStatus.Online}
          onResume={onResume}
        />
        <SessionInput
          tab={tab}
          session={session}
          controller={controller}
          connection={state.connection}
          deviceStatus={deviceStatus}
          chips={<SessionChips session={session} state={state} switchModel={switchModel} switchMode={switchMode} />}
        />
      </section>
    </LocalPathProvider>
  )
}

const tabClass =
  "border-0 bg-transparent px-0 pt-0 pb-[12px] text-[13px] text-muted-foreground hover:bg-transparent hover:text-muted-foreground dark:hover:bg-transparent session:h-[29px] session:pb-[4px] session:text-[11px] session:short:h-[25px]"

const activeTabClass = "border-b-2 border-primary text-primary hover:text-primary"
