import { ConnectionStatus, ErrorCode, ProviderFilterValue } from "@protocol"
import { SessionsPage } from "@/pages/sessions"
import { SessionCreation, StartTicketWork } from "@/features/create-session"
import { PairDevice } from "@/features/pair-device"
import { DeviceAccess } from "@/features/device-access"
import { Segmented, TicketBoard } from "@/widgets/ticket-board"
import { useTranslation } from "@/shared/lib/hooks"
import { useSessionChoice } from "@/shared/lib/session-choice"
import { useRuntime } from "@/shared/lib/runtime"
import type { HomeViewProps } from "./model/types/home-view.types"
import { sessionCreationProps, startTicketWork } from "./model/session-creation-props"
import { useHost } from "@/shared/lib/host"
import { useSessionPageLoader } from "./model/session-pages/use-session-page-loader"
import { HomeTab } from "./config/values"
import { findSession } from "./model/find-session"
import { HOME_IDS } from "./config/test-ids"

const HOME_TAB_STORAGE_KEY = "agent-remote:home-tab"

export function HomeView({ model }: HomeViewProps) {
  const host = useHost()
  const { t } = useTranslation()
  const runtime = useRuntime()
  const [tab, setTab] = useSessionChoice(HOME_TAB_STORAGE_KEY, Object.values(HomeTab), HomeTab.Sessions)
  const pageLoader = useSessionPageLoader(model.state.deviceId, model.state.snapshot?.cursor.streamId ?? null)
  const jira = model.state.snapshot?.jira
  const creation = sessionCreationProps(model)
  // The tab shows only where the host reaches a relay and the Mac has Jira settings at all.
  const tasks = jira !== undefined && Boolean(runtime.client?.jira)

  const openSession = async (sessionId: string) => {
    model.setResult("")

    // A ticket's chat may be older than the snapshot's newest sessions: the device's pages have it.
    const session = await findSession(
      sessionId,
      model.state.snapshot?.sessions ?? [],
      pageLoader.loadPage && ((cursor) => pageLoader.loadPage!(ProviderFilterValue.All, cursor)),
    ).catch(() => undefined) // ignore: an unreadable page leaves the chat not found, said below

    if (session) void model.selection.select(session)
    else model.setResult(ErrorCode.SESSION_UNAVAILABLE)
  }

  return (
    <>
      {tasks ? (
        <Segmented
          options={[
            { value: HomeTab.Sessions, label: t("sessionsTab") },
            { value: HomeTab.Tasks, label: t("tasksTab") },
          ]}
          value={tab}
          onChange={setTab}
          label={t("tasksTab")}
          testId={HOME_IDS.tabs}
        />
      ) : null}
      {tasks && tab === HomeTab.Tasks ? (
        <TicketBoard
          deviceId={model.state.deviceId ?? undefined}
          configured={jira === true}
          onOpenSession={(sessionId) => void openSession(sessionId)}
          startWork={(issue) => (
            <StartTicketWork
              ticketKey={issue.key}
              projects={creation.projects ?? []}
              online={creation.online}
              onStart={(cwd, provider) => startTicketWork(model, issue, cwd, provider)}
            />
          )}
        />
      ) : (
        <SessionsPage
          sessions={model.state.snapshot?.sessions ?? []}
          pageScope={pageLoader.scope}
          onLoadPage={pageLoader.loadPage}
          creation={<SessionCreation {...creation} />}
          connected={!!model.devices.length}
          loading={model.loading}
          onSelect={(session) => {
            model.setResult("")
            void model.selection.select(session)
          }}
        >
          {model.devices.length && host.capabilities.revokeDevice ? (
            <DeviceAccess devices={model.devices} connectors={model.state.connectors} revoke={(id) => void model.revoke(id)} />
          ) : host.capabilities.pairDevice ? (
            <PairDevice controller={model.pairing} online={model.state.connection === ConnectionStatus.Online} />
          ) : null}
        </SessionsPage>
      )}
    </>
  )
}
