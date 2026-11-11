import type { ComponentProps } from "react"
import { ConnectionStatus, DeviceStatus } from "@protocol"
import { InterruptButton } from "@/features/send-command"
import { useCommandFixture } from "../../model/use-command-fixture"
import { terminalSession } from "../../fixtures/session"

type Props = ComponentProps<typeof InterruptButton>

export function InterruptButtonStory({
  session = terminalSession,
  connection = ConnectionStatus.Online,
}: Partial<Pick<Props, "session" | "connection">>) {
  const controller = useCommandFixture()

  return <InterruptButton session={session} connection={connection} deviceStatus={DeviceStatus.Online} controller={controller} />
}
