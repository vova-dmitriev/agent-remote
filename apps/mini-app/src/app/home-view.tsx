import { useState } from "react"
import { ConnectionStatus } from "@protocol"
import { SessionsPage } from "@/pages/sessions"
import { SessionCreation, StartTicketWork } from "@/features/create-session"
import { PairDevice } from "@/features/pair-device"
import { DeviceAccess } from "@/features/device-access"
import { Segmented, TicketBoard } from "@/widgets/ticket-board"
import { useTranslation } from "@/shared/lib/hooks"
import { useRuntime } from "@/shared/lib/runtime"
import type { HomeViewProps } from "./model/types/home-view.types"
import { sessionCreationProps, startTicketWork } from "./model/session-creation-props"
import { useHost } from "@/shared/lib/host"
import { useSessionPageLoader } from "./model/session-pages/use-session-page-loader"
import { HomeTab } from "./config/values"
import { HOME_IDS } from "./config/test-ids"

export function HomeView({ model }: HomeViewProps) {
  const host = useHost()
  const { t } = useTranslation()
  const runtime = useRuntime()
  const [tab, setTab] = useState<HomeTab>(HomeTab.Sessions)
  const pageLoader = useSessionPageLoader(model.state.deviceId, model.state.snapshot?.cursor.streamId ?? null)
  const jira = model.state.snapshot?.jira
  const creation = sessionCreationProps(model)
  // The tab shows only where the host reaches a relay and the Mac has Jira settings at all.
  const tasks = jira !== undefined && Boolean(runtime.client?.jira)

  const openSession = (sessionId: string) => {
    const session = model.state.snapshot?.sessions.find((entry) => entry.id === sessionId)

    model.setResult("")
    // ponytail: a chat older than the snapshot's newest opens once it appears there, like a freshly started one.
    if (session) void model.selection.select(session)
    else model.commands.openCreatedSession(sessionId)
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
          onOpenSession={openSession}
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
