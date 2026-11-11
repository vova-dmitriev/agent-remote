/** How much of a message a reply quotes. */
const QUOTE_LIMIT = 280

/** The draft with a Markdown quote of a message in front, cut at `QUOTE_LIMIT` characters. */
export function quoteMessage(text: string, draft: string): string {
  const quoted = text.length > QUOTE_LIMIT ? text.slice(0, QUOTE_LIMIT) + "…" : text

  const lines = quoted
    .trim()
    .split("\n")
    .map((line) => (line ? "> " + line : ">"))

  return lines.join("\n") + "\n\n" + draft
}
