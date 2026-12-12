import { useState } from "react"

function readChoice<T extends string>(storageKey: string, values: readonly T[], fallback: T): T {
  try {
    const stored = globalThis.sessionStorage?.getItem(storageKey)

    return values.find((value) => value === stored) ?? fallback
  } catch {
    return fallback
  }
}

/**
 * A choice that outlives its screen for this app session: back from a chat restores it, a fresh launch starts
 * from `fallback`. An unknown stored value also reads as `fallback`.
 */
export function useSessionChoice<T extends string>(storageKey: string, values: readonly T[], fallback: T) {
  const [choice, setChoice] = useState(() => readChoice(storageKey, values, fallback))

  const choose = (next: T) => {
    setChoice(next)

    try {
      globalThis.sessionStorage?.setItem(storageKey, next)
    } catch {
      // Storage can be unavailable (private mode, blocked site data); the choice then lasts while the screen stays.
    }
  }

  return [choice, choose] as const
}
