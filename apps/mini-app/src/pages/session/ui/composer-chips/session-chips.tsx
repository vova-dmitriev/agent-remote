import { ContextChip, EffortChip } from "@/features/switch-model"
import { ModeChip } from "@/features/switch-permission-mode"
import { useTranslation } from "@/shared/lib/hooks"
import { feedbackText } from "@/shared/lib/i18n"
import { Toast } from "@/shared/ui/toast"
import { SESSION_PAGE_IDS } from "@/pages/session/config/test-ids"
import type { SessionChipsProps } from "../session-page.types"
import { sessionModels } from "../header/session-models"

/** The composer's chips: permission mode, context window and effort, each where the session can show it. */
export function SessionChips({ session, state, switchModel, switchMode }: SessionChipsProps) {
  const { t } = useTranslation()
  const choice = switchModel ? sessionModels(session, state) : null
  const offline = choice?.disabled ?? true

  return (
    <>
      {switchMode ? <ModeChip session={session} controller={switchMode} disabled={offline || !session.capabilities.terminalInput} /> : null}
      {choice && switchModel ? (
        <>
          <ContextChip session={session} models={choice.models} controller={switchModel} disabled={choice.disabled} />
          <EffortChip session={session} models={choice.models} controller={switchModel} disabled={choice.disabled} />
        </>
      ) : null}
      {switchMode?.error ? (
        <Toast show={switchMode.error} testId={SESSION_PAGE_IDS.modeError}>
          {feedbackText(switchMode.error, t)}
        </Toast>
      ) : null}
    </>
  )
}
