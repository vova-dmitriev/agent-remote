/** Which of the sprint's open tickets the board shows. */
export const TicketScope = {
  Mine: "mine",
  Open: "open",
} as const

export type TicketScope = (typeof TicketScope)[keyof typeof TicketScope]
