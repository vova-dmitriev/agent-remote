/**
 * The version of the frames that cross the daemon ↔ relay WebSocket.
 *
 * Rule: adding or changing a field in any frame between the daemon and the relay requires bumping `Current`.
 * Both sides parse frames strictly, so an unannounced field breaks the older peer.
 *
 * The daemon sends its version in the device `Auth` frame; a daemon that sends none speaks version 1. The relay
 * accepts `MinimumSupported` through `Current`, rejects anything else with `PROTOCOL_UNSUPPORTED` and close code
 * 4004, and repeats the negotiated version in `Authenticated` only to a daemon that sent one.
 *
 * From version 2 on, versioning removes release-order constraints: capabilities and frame changes can be gated on
 * the negotiated version instead of a one-time release order (as `subagentHistory` needed: relay before daemons).
 * Introducing the field itself still needs one: a relay older than version 2 rejects an `Auth` frame that carries
 * `protocolVersion`, so such relays must be upgraded before daemons that send it (see docs/desktop.md).
 * The relay strips unknown `Auth` fields from now on, so a later field never repeats that.
 */
export const RELAY_PROTOCOL = { Current: 20, MinimumSupported: 1 } as const;

/** The first version that carries each later frame change; gate on the negotiated version. */
export const RelayProtocolFeature = {
  /** `pinned` on snapshot sessions and the relay's `SessionPin` frame. */
  SessionPins: 3,
  /** The relay's `SessionRename` frame: the device renames the session in its agent. */
  SessionRename: 4,
  /** The relay's `FileRequest` frame and the device's `FileResult`: the app reads a file a session changed. */
  SessionFiles: 5,
  /** Session `usage` and `rateLimits` on the snapshot, the relay's `AnalyticsRequest` and the device's `AnalyticsResult`. */
  Analytics: 6,
  /** Session `permissionMode`, permission `rule`, `allow_always`, and the relay's `RulesRequest` / device's `RulesResult`. */
  Rules: 7,
  /** Session `createdAt`: when the owner created it from the app. */
  SessionCreatedAt: 8,
  /** The relay's `SessionRemove` frame: the device hides, archives or ends a session. */
  SessionRemove: 9,
  /** Snapshot `models`, a create action's `model`, and the relay's `SessionModel` frame: the owner picks models. */
  ModelChoice: 10,
  /** The relay's `SessionModel` frame carries a `requestId` and the device answers with `SessionModelResult`. */
  ModelSwitchReply: 11,
  /** Structured Claude multi-select questions and their answers. */
  UserInputMultiple: 12,
  /** Available skill metadata for the owned session's slash menu. */
  Skills: 12,
  /** Bounded session catalog pages, independent of the initial snapshot. */
  SessionPages: 12,
  /** Snapshot `projects`, the relay's `SessionCreate` and the device's `SessionCreateResult`. */
  ProjectSessions: 13,
  /** The relay's `HistoryRead` with the `outline` direction: every owner's message of a session. */
  HistoryOutline: 14,
  /** The relay's `HistoryRead` with the `search` direction: a session's messages that hold the owner's words. */
  HistorySearch: 15,
  /** Session `terminalInput` and the `terminal_input` command: the Terminal tab types into the session's terminal. */
  TerminalInput: 16,
  /** Session `unread` on the snapshot and the relay's `SessionRead` frame: the owner's read marks. */
  SessionUnread: 17,
  /** Session `effort`, the `shift_tab` terminal key and the relay's `SessionPermissionMode` frame. */
  SessionControls: 18,
  // 19 is taken by localhost preview's port ownership checks (codex/localhost-preview), already running on a lane.
  /** The relay's `JiraRequest` / device's `JiraResult`, snapshot `jira`, and a project session's `title` and `prompt`. */
  Jira: 20,
} as const;

/** The version of a daemon that sends no `protocolVersion`. */
export const UNVERSIONED_RELAY_PROTOCOL = 1;

/** Whether the relay speaks a daemon's protocol version. */
export const supportsRelayProtocol = (version: number) =>
  version >= RELAY_PROTOCOL.MinimumSupported && version <= RELAY_PROTOCOL.Current;
