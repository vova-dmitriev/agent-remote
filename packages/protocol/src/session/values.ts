export const DeviceStatus = {
  Online: 'online',
  Offline: 'offline',
} as const;

export type DeviceStatus = (typeof DeviceStatus)[keyof typeof DeviceStatus];

export const ConnectionStatus = {
  Connecting: 'connecting',
  Online: 'online',
  Offline: 'offline',
  Expired: 'expired',
} as const;

export type ConnectionStatus = (typeof ConnectionStatus)[keyof typeof ConnectionStatus];

/**
 * How the owner removes a session from the lists: hide it in Agent Remote only, also archive it in its agent (Codex
 * threads; Claude has no archive), or also stop the agent. A hidden session comes back with its next message.
 */
export const SessionRemoval = {
  Hide: 'hide',
  Archive: 'archive',
  End: 'end',
} as const;
export type SessionRemoval = (typeof SessionRemoval)[keyof typeof SessionRemoval];

export const SessionStatus = {
  Unknown: 'unknown',
  Idle: 'idle',
  Running: 'running',
  WaitingPermission: 'waiting_permission',
  WaitingInput: 'waiting_input',
  Ended: 'ended',
} as const;

export type SessionStatus = (typeof SessionStatus)[keyof typeof SessionStatus];

/** How many sessions one device reports at once: every open terminal and thread on a busy Mac. */
export const SessionListLimits = { PageSize: 30, DeviceCursorLength: 1024, CursorLength: 4096 } as const;
export const MAX_DEVICE_SESSIONS = SessionListLimits.PageSize;

/** The most unread replies a session counts; the lists show more as "99+". */
export const MAX_UNREAD_MESSAGES = 99;

/** A connector per cmux surface or terminal session in use, plus the native, Codex and desktop ones. */
export const MAX_DEVICE_CONNECTORS = MAX_DEVICE_SESSIONS + 20;

export const IntegrationState = {
  Ready: 'ready',
  NeedsSetup: 'needs_setup',
  NeedsRestart: 'needs_restart',
  Unsupported: 'unsupported',
  Disconnected: 'disconnected',
} as const;

export type IntegrationState = (typeof IntegrationState)[keyof typeof IntegrationState];

export const IntegrationReason = {
  CliWrapperRequired: 'CLI_WRAPPER_REQUIRED',
} as const;

export type IntegrationReason = (typeof IntegrationReason)[keyof typeof IntegrationReason];

export const BindingState = {
  Verified: 'verified',
  Unverified: 'unverified',
} as const;

export type BindingState = (typeof BindingState)[keyof typeof BindingState];

export const StatusConfidence = {
  Observed: 'observed',
  Inferred: 'inferred',
} as const;

export type StatusConfidence = (typeof StatusConfidence)[keyof typeof StatusConfidence];

export const NativeRestartState = {
  Available: 'available',
  Missing: 'missing',
  Ambiguous: 'ambiguous',
} as const;

export type NativeRestartState = (typeof NativeRestartState)[keyof typeof NativeRestartState];

export const ActivityKind = {
  Command: 'command',
  Read: 'read',
  Write: 'write',
  Search: 'search',
  Web: 'web',
  Tool: 'tool',
} as const;

export type ActivityKind = (typeof ActivityKind)[keyof typeof ActivityKind];

/** Lifecycle of one tool call surfaced as a history item (subagent transcripts). */
export const ToolActivityPhase = {
  Started: 'started',
  Completed: 'completed',
  Failed: 'failed',
} as const;

export type ToolActivityPhase = (typeof ToolActivityPhase)[keyof typeof ToolActivityPhase];

export const SubagentStatus = {
  Queued: 'queued',
  Running: 'running',
  WaitingInput: 'waiting_input',
  Completed: 'completed',
  Failed: 'failed',
  Stopped: 'stopped',
  Unknown: 'unknown',
} as const;

export type SubagentStatus = (typeof SubagentStatus)[keyof typeof SubagentStatus];

/** A Claude session's permission mode as its hooks report it; Shift+Tab cycles through all but `bypassPermissions`. */
export const PermissionMode = {
  Default: 'default',
  AcceptEdits: 'acceptEdits',
  Plan: 'plan',
  Auto: 'auto',
  Bypass: 'bypassPermissions',
} as const;

export type PermissionMode = (typeof PermissionMode)[keyof typeof PermissionMode];
