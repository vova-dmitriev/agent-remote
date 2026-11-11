export const CommandStatus = {
  Accepted: 'accepted',
  Dispatched: 'dispatched',
  Rejected: 'rejected',
  Unknown: 'unknown',
} as const;

export type CommandStatus = (typeof CommandStatus)[keyof typeof CommandStatus];

export const CommandActionType = {
  Prompt: 'prompt',
  CreateSession: 'create_session',
  RestartSession: 'restart_session',
  Escape: 'escape',
  Interrupt: 'interrupt',
  Permission: 'permission',
  UserInput: 'user_input',
  /** Text typed into the session's terminal and/or one key pressed there, from the app's Terminal tab. */
  TerminalInput: 'terminal_input',
} as const;

export type CommandActionType = (typeof CommandActionType)[keyof typeof CommandActionType];

export const PermissionDecision = {
  Allow: 'allow',
  /** Allow, and let the same command through without asking from now on (a rule stop only). */
  AllowAlways: 'allow_always',
  Deny: 'deny',
  Local: 'local',
} as const;

export type PermissionDecision = (typeof PermissionDecision)[keyof typeof PermissionDecision];

export const AgentProvider = {
  Claude: 'claude',
  Codex: 'codex',
} as const;

export type AgentProvider = (typeof AgentProvider)[keyof typeof AgentProvider];

export const CapabilityKey = {
  Prompt: 'prompt',
  Interrupt: 'interrupt',
  Permission: 'permission',
  UserInput: 'userInput',
  CreateSession: 'createSession',
  RestartSession: 'restartSession',
  TerminalInput: 'terminalInput',
} as const;

export type CapabilityKey = (typeof CapabilityKey)[keyof typeof CapabilityKey];

export const RemotePermissionDecision = {
  Allow: PermissionDecision.Allow,
  AllowAlways: PermissionDecision.AllowAlways,
  Deny: PermissionDecision.Deny,
} as const;
export type RemotePermissionDecision =
  (typeof RemotePermissionDecision)[keyof typeof RemotePermissionDecision];

export const PromptDelivery = {
  WhenIdle: 'when_idle',
  Immediate: 'immediate',
} as const;

export type PromptDelivery = (typeof PromptDelivery)[keyof typeof PromptDelivery];

/** Keys the app's Terminal tab presses in a session's terminal. */
export const TerminalKey = {
  Enter: 'enter',
  Escape: 'escape',
  Tab: 'tab',
  Up: 'up',
  Down: 'down',
  Interrupt: 'ctrl_c',
  ShiftTab: 'shift_tab',
} as const;

export type TerminalKey = (typeof TerminalKey)[keyof typeof TerminalKey];

/** The longest text one terminal input types. */
export const TERMINAL_INPUT_MAX_CHARS = 4096;
