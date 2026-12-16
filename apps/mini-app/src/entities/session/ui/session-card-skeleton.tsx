import { Skeleton } from "@/shared/ui/skeleton"
import { SESSION_CARD_IDS } from "../config/test-ids"
import { sessionCardBodyClass, sessionCardClass } from "./session-class"

/** Mirrors `SessionCard`: title row, source and status row (bars inset by 2px to their 20px/16px line heights), status dot. */
export function SessionCardSkeleton() {
  return (
    <div className={sessionCardClass} data-testid={SESSION_CARD_IDS.skeleton} aria-hidden="true">
      <div className={sessionCardBodyClass}>
        <Skeleton className="col-span-full row-start-1 my-[2px] h-4 w-44 max-w-full" />
        <Skeleton className="row-start-2 my-[2px] h-3 w-40 max-w-full" />
        <Skeleton className="row-start-2 my-[2px] h-3 w-24" />
      </div>
      <Skeleton className="size-2 shrink-0 rounded-full" />
    </div>
  )
}
