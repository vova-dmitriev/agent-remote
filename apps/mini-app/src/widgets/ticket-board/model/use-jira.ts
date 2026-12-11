import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ErrorCode, JiraRequestKind, type JiraAttachment, type JiraRequest } from "@protocol"
import { useRuntime } from "@/shared/lib/runtime"

const JIRA_KEY = "jira"

function useJira(deviceId: string | undefined) {
  const runtime = useRuntime()
  const client = runtime.client

  return {
    epoch: runtime.epoch,
    available: Boolean(deviceId && client?.jira),
    ask: async (request: JiraRequest) => {
      if (!deviceId || !client?.jira) throw new Error(ErrorCode.NO_AUTHENTICATED_CLIENT)

      return client.jira(deviceId, request)
    },
  }
}

/** The active sprint's open tickets of the device's Jira board, with each ticket's chats. */
export function useTicketBoard(deviceId: string | undefined, enabled: boolean) {
  const jira = useJira(deviceId)

  return useQuery({
    queryKey: [JIRA_KEY, jira.epoch, deviceId, JiraRequestKind.Board],
    queryFn: async () => {
      const reply = await jira.ask({ kind: JiraRequestKind.Board })

      if (reply.kind !== JiraRequestKind.Board) throw new Error(ErrorCode.INVALID_FRAME)

      return reply.board
    },
    enabled: enabled && jira.available,
    // A Jira refusal or an offline Mac does not heal on its own within seconds; the owner retries from the tab.
    retry: false,
    refetchOnWindowFocus: false,
  })
}

/** One ticket with its attachments and comments. */
export function useTicket(deviceId: string | undefined, key: string | null) {
  const jira = useJira(deviceId)

  return useQuery({
    queryKey: [JIRA_KEY, jira.epoch, deviceId, JiraRequestKind.Issue, key],
    queryFn: async () => {
      const reply = await jira.ask({ kind: JiraRequestKind.Issue, key: key ?? "" })

      if (reply.kind !== JiraRequestKind.Issue) throw new Error(ErrorCode.INVALID_FRAME)

      return reply.issue
    },
    enabled: Boolean(key) && jira.available,
    retry: false,
    refetchOnWindowFocus: false,
  })
}

/** Reads an attachment small enough to open in the app; a one-off read, never cached. */
export function useTicketAttachment(deviceId: string | undefined, open: (attachment: JiraAttachment) => void) {
  const jira = useJira(deviceId)
  const [opening, setOpening] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const read = async (key: string, attachmentId: string) => {
    setOpening(attachmentId)
    setError(null)

    try {
      const reply = await jira.ask({ kind: JiraRequestKind.Attachment, key, attachmentId })

      if (reply.kind !== JiraRequestKind.Attachment) throw new Error(ErrorCode.INVALID_FRAME)
      open(reply.attachment)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : ErrorCode.INTERNAL_ERROR)
    } finally {
      setOpening(null)
    }
  }

  return { opening, error, read, reset: () => setError(null) }
}
