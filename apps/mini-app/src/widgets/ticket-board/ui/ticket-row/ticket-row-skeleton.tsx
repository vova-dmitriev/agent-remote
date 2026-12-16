import { Skeleton } from "@/shared/ui/skeleton"

/** Mirrors `TicketRow`: key, status and time on a 16px line, a 20px summary line, the 16px chats line. */
export function TicketRowSkeleton({ summaryWidth }: { summaryWidth: string }) {
  return (
    <div className="grid gap-[4px] px-[12px] py-[8px]" aria-hidden="true">
      <div className="flex h-[16px] items-center gap-[8px]">
        <Skeleton className="h-[10px] w-[56px]" />
        <Skeleton className="h-[14px] w-[64px] rounded-full" />
        <Skeleton className="ml-auto h-[10px] w-[44px]" />
      </div>
      <Skeleton className={"my-[3px] h-[14px] " + summaryWidth} />
      <Skeleton className="my-[3px] h-[10px] w-[64px]" />
    </div>
  )
}
