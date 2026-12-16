import { useState } from "react"
import { Bot, Folder, Play } from "lucide-react"
import { AgentProvider } from "@protocol"
import { ProviderFilterValue } from "@/entities/session"
import { feedbackText } from "@/shared/lib/i18n"
import { useTranslation } from "@/shared/lib/hooks"
import { Button } from "@/shared/ui/button"
import { ChoiceDropdown, SearchChoice } from "@/shared/ui/dropdown"
import { noticeVariants } from "@/shared/ui/notice"
import { mutedTextClass } from "@/shared/ui/text"
import { chipFieldClass, chipLabelClass } from "@/features/create-session/config/chip-classes"
import { SESSION_CREATE_IDS } from "@/features/create-session/config/test-ids"
import { useProjectStart } from "@/features/create-session/model/use-project-start"
import type { StartTicketWorkProps } from "./start-ticket-work.types"

const ids = SESSION_CREATE_IDS.ticket

/** A ticket with no chat yet: a new session in a chosen project with a chosen agent, named after the ticket. */
export function StartTicketWork({ ticketKey, projects, online, onStart }: StartTicketWorkProps) {
  const { t } = useTranslation()
  const { starting, error, start } = useProjectStart()
  const [provider, setProvider] = useState<AgentProvider>(AgentProvider.Claude)
  const [project, setProject] = useState(projects[0] ?? "")
  const cwd = projects.includes(project) ? project : (projects[0] ?? "")

  return (
    <div className="grid gap-[8px]" data-testid={ids.root}>
      <div className="flex flex-wrap items-center gap-[8px]">
        <ChoiceDropdown
          value={provider}
          onChange={setProvider}
          label={t("sessionProvider")}
          triggerLabel={provider === AgentProvider.Codex ? ProviderFilterValue.Codex : ProviderFilterValue.Claude}
          icon={Bot}
          ids={ids.provider}
          className={chipFieldClass}
          labelClassName={chipLabelClass}
          options={[
            { value: AgentProvider.Claude, label: "Claude", testId: SESSION_CREATE_IDS.claude },
            { value: AgentProvider.Codex, label: "Codex", testId: SESSION_CREATE_IDS.codex },
          ]}
        />
        <SearchChoice
          value={cwd}
          onChange={setProject}
          label={t("sessionProject")}
          triggerLabel={cwd}
          icon={Folder}
          ids={ids.project}
          searchLabel={t("sessionProjectSearch")}
          className={chipFieldClass}
          labelClassName={chipLabelClass}
          options={projects.map((path) => ({ value: path, label: path, testId: SESSION_CREATE_IDS.projectOption }))}
        />
      </div>
      <p className={mutedTextClass + " text-[12px]"}>{t("ticketFirstPrompt", { key: ticketKey })}</p>
      <Button
        type="button"
        className="justify-self-start"
        data-testid={ids.submit}
        disabled={!online || !cwd || starting}
        onClick={() => void start(() => onStart(cwd, provider))}
      >
        <Play aria-hidden="true" size={14} />
        {t(starting ? "ticketStarting" : "ticketStartWork")}
      </Button>
      {error ? (
        <p className={noticeVariants()} role="alert" data-testid={ids.error}>
          {feedbackText(error, t)}
        </p>
      ) : null}
    </div>
  )
}
