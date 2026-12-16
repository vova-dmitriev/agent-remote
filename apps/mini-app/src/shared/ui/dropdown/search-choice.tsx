import { useState } from "react"
import * as Popover from "@radix-ui/react-popover"
import { Check, ChevronDown } from "lucide-react"
import { cn } from "@/shared/lib/utils"
import { Button } from "../button"
import { Input } from "../input"
import { usePortalContainer } from "../modal"
import { choiceTriggerClass, menuItemClass } from "./menu/menu-item-class"
import type { SearchChoiceProps } from "./choice-dropdown.types"

/**
 * A choice chip whose list has a search field: a popover with a listbox, since a menu may hold only its items.
 * The options whose label contains the search text, in any case, stay listed.
 */
export function SearchChoice<Value extends string>({
  value,
  label,
  triggerLabel,
  icon: Icon,
  options,
  onChange,
  ids,
  className,
  labelClassName,
  disabled = false,
  searchLabel,
}: SearchChoiceProps<Value>) {
  const [open, setOpen] = useState(false)
  const container = usePortalContainer()
  const [query, setQuery] = useState("")
  const needle = query.trim().toLowerCase()
  const shown = needle ? options.filter((option) => option.label.toLowerCase().includes(needle)) : options

  function toggle(next: boolean) {
    setOpen(next)
    if (!next) setQuery("")
  }

  return (
    <div role="group" aria-label={label} className={className} data-testid={ids.root}>
      <Popover.Root open={open} onOpenChange={toggle}>
        <Popover.Trigger asChild>
          <Button
            type="button"
            variant="ghost"
            className={choiceTriggerClass}
            aria-label={label + ": " + triggerLabel}
            title={label + ": " + triggerLabel}
            data-testid={ids.trigger}
            data-value={value}
            disabled={disabled}
          >
            <Icon aria-hidden="true" size={15} />
            <span className={labelClassName}>{triggerLabel}</span>
            <ChevronDown aria-hidden="true" size={12} />
          </Button>
        </Popover.Trigger>
        <Popover.Portal container={container}>
          <Popover.Content
            align="end"
            sideOffset={8}
            collisionPadding={12}
            className={panelClass}
            aria-label={label}
            data-testid={ids.panel}
          >
            <Input
              className="mb-[6px] h-[34px] px-[10px] py-0 text-[14px]"
              value={query}
              placeholder={searchLabel}
              aria-label={searchLabel}
              autoComplete="off"
              spellCheck={false}
              data-testid={ids.search}
              onChange={(event) => setQuery(event.target.value)}
            />
            <div role="listbox" aria-label={label}>
              {shown.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={option.value === value}
                  className={cn(menuItemClass, "text-left hover:bg-highlight", option.value === value && "bg-highlight")}
                  disabled={option.disabled}
                  data-disabled={option.disabled ? "" : undefined}
                  data-testid={option.testId}
                  data-value={option.value}
                  onClick={() => {
                    onChange(option.value)
                    toggle(false)
                  }}
                >
                  <span className="min-w-0 flex-1 whitespace-normal wrap-anywhere">{option.label}</span>
                  {option.value === value ? <Check aria-hidden="true" size={16} className="text-primary" /> : null}
                </button>
              ))}
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  )
}

const panelClass =
  "z-[80] max-h-[var(--radix-popover-content-available-height)] w-[min(calc(100vw_-_24px),28rem)] overflow-y-auto rounded-[14px] border border-border bg-surface p-[6px] text-foreground shadow-[0_12px_36px_color-mix(in_srgb,var(--foreground)_14%,transparent)] outline-none"
