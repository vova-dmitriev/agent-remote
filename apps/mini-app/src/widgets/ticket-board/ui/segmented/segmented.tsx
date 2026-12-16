import { Button } from "@/shared/ui/button"
import { SEGMENTED_IDS } from "@/widgets/ticket-board/config/test-ids"
import type { SegmentedProps } from "./segmented.types"

/** A row of mutually exclusive choices, styled like the session list's agent filter. */
export function Segmented<T extends string>({ options, value, onChange, label, testId }: SegmentedProps<T>) {
  return (
    <div className="mb-[8px] flex w-fit gap-[2px] rounded-[12px] bg-surface p-[4px]" data-testid={testId} aria-label={label}>
      {options.map((option) => (
        <Button
          key={option.value}
          variant="ghost"
          className={optionClass}
          data-testid={SEGMENTED_IDS.option}
          data-value={option.value}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </Button>
      ))}
    </div>
  )
}

const optionClass =
  "h-[30px] rounded-[9px] px-[14px] py-0 text-[12px] text-muted-foreground hover:text-muted-foreground aria-pressed:bg-accent dark:hover:aria-pressed:bg-accent aria-pressed:text-foreground aria-pressed:shadow-[inset_0_0_0_1px_var(--accent)]"
