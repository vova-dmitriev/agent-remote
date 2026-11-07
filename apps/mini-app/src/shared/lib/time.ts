const formats = new Map<string, Intl.DateTimeFormat>()

/** A moment as a date and time to the second in the device's time zone ("22 Oct, 18:05:07"), one format app-wide. */
export function formatMoment(at: number, language: string) {
  let format = formats.get(language)

  if (!format) {
    format = new Intl.DateTimeFormat(language, {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })

    formats.set(language, format)
  }

  return format.format(at)
}
