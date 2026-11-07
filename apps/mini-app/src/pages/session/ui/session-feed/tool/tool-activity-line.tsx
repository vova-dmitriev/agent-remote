import { Check, LoaderCircle, X, type LucideIcon } from "lucide-react"
import { ActivityKind, ToolActivityPhase } from "@protocol"
import { useTranslation } from "@/shared/lib/hooks"
import { cn } from "@/shared/lib/utils"
import { TOOL_ACTIVITY_IDS } from "@/pages/session/config/test-ids"
import type { ToolActivityLineProps } from "./tool-activity-line.types"

const phaseIcons: Record<ToolActivityPhase, LucideIcon> = {
  [ToolActivityPhase.Started]: LoaderCircle,
  [ToolActivityPhase.Completed]: Check,
  [ToolActivityPhase.Failed]: X,
}

const phaseLabels = {
  [ToolActivityPhase.Started]: "toolRunning",
  [ToolActivityPhase.Completed]: "toolCompleted",
  [ToolActivityPhase.Failed]: "toolFailed",
} as const

const phaseClass: Record<ToolActivityPhase, string> = {
  [ToolActivityPhase.Started]: "animate-spin text-status-busy motion-reduce:animate-none",
  [ToolActivityPhase.Completed]: "text-status-ready",
  [ToolActivityPhase.Failed]: "text-danger",
}

/** One tool call of a transcript as a terminal-like line: outcome first, then tool name and input summary. Output is never shown. */
export function ToolActivityLine({ id, tool, detail }: ToolActivityLineProps) {
  const { t } = useTranslation()
  const PhaseIcon = phaseIcons[tool.phase]

  return (
    <div
      className="mb-[4px] flex min-w-0 items-center gap-[8px] px-[4px] py-[2px] font-mono text-[12px] text-muted-foreground"
      data-testid={TOOL_ACTIVITY_IDS.root}
      data-message-id={id}
      data-tool-phase={tool.phase}
      data-tool-kind={tool.kind ?? ActivityKind.Tool}
    >
      <PhaseIcon
        className={cn("flex-none", phaseClass[tool.phase])}
        size={14}
        strokeWidth={1.5}
        role="img"
        aria-label={t(phaseLabels[tool.phase])}
        data-testid={TOOL_ACTIVITY_IDS.phase}
      />
      <span className="flex-none font-medium text-foreground" data-testid={TOOL_ACTIVITY_IDS.name}>
        {tool.name ?? t("toolCall")}
      </span>
      {detail ? (
        <span className="min-w-0 flex-1 truncate" data-testid={TOOL_ACTIVITY_IDS.detail} title={detail}>
          {detail}
        </span>
      ) : null}
    </div>
  )
}
