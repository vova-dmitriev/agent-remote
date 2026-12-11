/** The home screen's views: the owner's sessions, or the sprint's tickets when the Mac reads Jira. */
export const HomeTab = {
  Sessions: "sessions",
  Tasks: "tasks",
} as const

export type HomeTab = (typeof HomeTab)[keyof typeof HomeTab]
