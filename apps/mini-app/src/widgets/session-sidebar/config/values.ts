export const SidebarKey = {
  Down: "ArrowDown",
  Up: "ArrowUp",
  Enter: "Enter",
  Escape: "Escape",
  Search: "k",
  /** Pins or unpins the row under the cursor (or the open session) while the list has focus. */
  Pin: "p",
  Left: "ArrowLeft",
  Right: "ArrowRight",
  Home: "Home",
  End: "End",
} as const

/** Sidebar width in px. At the 960 px desktop breakpoint the maximum still leaves the main pane 480 px. */
export const SidebarWidth = {
  Default: 280,
  Min: 220,
  Max: 480,
  KeyStep: 16,
} as const

/** Per-viewer sidebar width; the value is a decimal pixel count. */
export const SIDEBAR_WIDTH_STORAGE_KEY = "agent-remote:sidebar-width"

/** Per-viewer collapse state; the value is the string form of a boolean. */
export const SIDEBAR_COLLAPSED_STORAGE_KEY = "agent-remote:sidebar-collapsed"
