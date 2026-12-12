import { useState } from "react"

function readCollapsed(storageKey: string): ReadonlySet<string> {
  try {
    const stored: unknown = JSON.parse(globalThis.localStorage?.getItem(storageKey) ?? "[]")

    return new Set(Array.isArray(stored) ? stored.filter((key) => typeof key === "string") : [])
  } catch {
    return new Set()
  }
}

function writeCollapsed(storageKey: string, keys: ReadonlySet<string>) {
  try {
    globalThis.localStorage?.setItem(storageKey, JSON.stringify([...keys]))
  } catch {
    // Storage can be unavailable (private mode, blocked site data); the choice then lasts for this page only.
  }
}

/** Which groups are collapsed, remembered per viewer under `storageKey` when local storage is available. */
export function useCollapsedKeys(storageKey: string) {
  const [collapsed, setCollapsed] = useState(() => readCollapsed(storageKey))

  const toggle = (key: string) => {
    const next = new Set(collapsed)

    if (!next.delete(key)) next.add(key)

    setCollapsed(next)
    writeCollapsed(storageKey, next)
  }

  return { collapsed, toggle }
}
