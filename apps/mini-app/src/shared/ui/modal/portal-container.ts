import { createContext, useContext } from "react"

/**
 * Where popovers portal to. A modal `<dialog>` sits in the top layer and makes the rest of the page inert,
 * so a popover opened from inside it must render inside it; elsewhere this is null and Radix uses `body`.
 */
export const PortalContainerContext = createContext<HTMLElement | null>(null)

export const usePortalContainer = () => useContext(PortalContainerContext)
