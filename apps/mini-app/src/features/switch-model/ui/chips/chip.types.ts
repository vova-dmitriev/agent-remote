import type { AgentModel, Session } from "@protocol"
import type { SwitchModelController } from "@/features/switch-model/model/use-switch-model"

export interface ModelChipProps {
  session: Session
  /** The models the device's own sign-in of the session's agent offers. */
  models: AgentModel[]
  controller: SwitchModelController
  disabled: boolean
}
