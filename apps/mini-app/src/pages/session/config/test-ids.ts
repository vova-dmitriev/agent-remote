export const SESSION_PAGE_IDS = {
  loading: "session-page-loading",
  root: "session-page",
  copyId: "session-page-copy-id",
  pin: "session-page-pin",
  pinFailed: "session-page-pin-failed",
  usage: "session-page-usage",
  idCopied: "session-page-id-copied",
  back: "session-page-back",
  pill: "session-page-pill",
  modeError: "session-page-mode-error",
  title: "session-page-title",
  status: "session-page-status",
  sourceError: "session-page-source-error",
  questions: "session-questions",
  permissions: "session-page-permissions",
  history: "session-page-history",
  terminal: "session-page-terminal",
} as const

export const PERMISSION_IDS = {
  root: "session-permission",
  title: "session-permission-title",
  remaining: "session-permission-remaining",
  input: "session-permission-input",
  allow: "session-permission-allow",
  allowAlways: "session-permission-allow-always",
  deny: "session-permission-deny",
} as const

export const SESSION_FEED_IDS = {
  root: "session-feed",
  frame: "session-feed-frame",
  content: "session-feed-content",
  virtualList: "session-feed-virtual-list",
  virtualRow: "session-feed-virtual-row",
  rail: "session-feed-rail",
  railTrack: "session-feed-rail-track",
  railCap: "session-feed-rail-cap",
  marker: "session-feed-marker",
  railTick: "session-feed-rail-tick",
  preview: "session-feed-preview",
  previewOpen: "session-feed-preview-open",
  previewAuthor: "session-feed-preview-author",
  previewText: "session-feed-preview-text",
  previewTime: "session-feed-preview-time",
  bottom: "session-feed-bottom",
  terminal: "session-feed-terminal",
  message: "session-feed-message",
  text: "session-feed-message-text",
  time: "session-feed-message-time",
  author: "session-feed-message-author",
  footer: "session-feed-message-footer",
  reply: "session-feed-message-reply",
  speak: "session-feed-message-speak",
  copy: "session-feed-message-copy",
  copied: "session-feed-message-copied",
  fold: "session-feed-message-fold",
  empty: "session-feed-empty",
  loading: "session-feed-loading",
  skeletonMessage: "session-feed-skeleton-message",
} as const

export const USER_INPUT_IDS = {
  root: "answer-question",
  body: "answer-question-body",
  title: "answer-question-title",
  question: "answer-question-field",
  option: "answer-question-option",
  other: "answer-question-other",
  custom: "answer-question-custom",
  submit: "answer-question-submit",
  skip: "answer-question-skip",
  remaining: "answer-question-remaining",
} as const

export const SUBAGENT_IDS = {
  root: "subagents",
  toggle: "subagents-toggle",
  list: "subagents-list",
  row: "subagent-row",
  open: "subagent-open",
  status: "subagent-status",
  task: "subagent-task",
  offline: "subagents-offline",
} as const

export const ACTIVITY_IDS = {
  root: "session-activity",
  spinner: "session-activity-spinner",
  label: "session-activity-label",
} as const

export const SUBAGENT_VIEW_IDS = {
  root: "subagent-view",
  back: "subagent-view-back",
  title: "subagent-view-title",
  status: "subagent-view-status",
  task: "subagent-view-task",
  offline: "subagent-view-offline",
  unavailable: "subagent-view-unavailable",
  error: "subagent-view-error",
  retry: "subagent-view-retry",
} as const

export const TOOL_ACTIVITY_IDS = {
  root: "tool-activity",
  name: "tool-activity-name",
  detail: "tool-activity-detail",
  phase: "tool-activity-phase",
} as const

export const FILE_VIEW_IDS = {
  root: "file-view",
  back: "file-view-back",
  path: "file-view-path",
  content: "file-view-content",
  loading: "file-view-loading",
  error: "file-view-error",
  retry: "file-view-retry",
  truncated: "file-view-truncated",
} as const

export const CHAT_SEARCH_IDS = {
  open: "chat-search-open",
  root: "chat-search",
  input: "chat-search-input",
  close: "chat-search-close",
  count: "chat-search-count",
  results: "chat-search-results",
  result: "chat-search-result",
  match: "chat-search-match",
  empty: "chat-search-empty",
  failed: "chat-search-failed",
} as const

export const TERMINAL_INPUT_IDS = {
  root: "terminal-input",
  text: "terminal-input-text",
  send: "terminal-input-send",
  key: "terminal-input-key",
  error: "terminal-input-error",
} as const
