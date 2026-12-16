import {
  analyticsReportSchema,
  HttpRequestMethod,
  jiraReplySchema,
  rulesReplySchema,
  type AnalyticsQuery,
  type JiraRequest,
  type RulesRequest,
} from "@protocol"
import { RelayCommandOperations } from "./relay-command-operations"

/** Reads the relay answers by asking the owner's device: usage counts, rules and the Jira board. */
export abstract class RelayDeviceOperations extends RelayCommandOperations {
  async usageReport(deviceId: string, analytics: AnalyticsQuery) {
    const query = new URLSearchParams(Object.entries(analytics).filter((entry): entry is [string, string] => entry[1] !== undefined))

    return analyticsReportSchema.parse(await this.request(this.device(deviceId, "/analytics?" + query)))
  }

  async rules(deviceId: string, request: RulesRequest) {
    return rulesReplySchema.parse(await this.post(this.device(deviceId, "/rules"), request))
  }

  async jira(deviceId: string, request: JiraRequest) {
    return jiraReplySchema.parse(await this.post(this.device(deviceId, "/jira"), request))
  }

  private device(deviceId: string, path: string) {
    return "/devices/" + encodeURIComponent(deviceId) + path
  }

  private post(path: string, body: unknown) {
    return this.request(path, { method: HttpRequestMethod.Post, body: JSON.stringify(body) })
  }
}
