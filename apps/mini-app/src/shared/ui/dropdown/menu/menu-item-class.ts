export const menuItemClass =
  "flex min-h-[42px] w-full min-w-0 cursor-pointer items-center justify-start gap-[10px] rounded-[8px] px-[10px] py-[8px] has-[>svg]:px-[10px] text-[13px] leading-[18px] outline-none select-none data-[disabled]:cursor-default data-[disabled]:opacity-[0.45] data-[highlighted]:bg-highlight data-[state=checked]:bg-highlight [&>svg]:flex-none"

/** A round chip trigger, like the composer's mode, context and effort chips. */
export const chipTriggerClass =
  "h-[36px] flex-none gap-[6px] rounded-full border-0 px-[12px] text-[14px] shadow-xs has-[>svg]:px-[12px] data-[state=open]:ring-2 data-[state=open]:ring-primary"

/** The labelled chip that opens a choice list, as in the new session form. */
export const choiceTriggerClass =
  "h-[30px] gap-[8px] rounded-[10px] border border-border bg-surface px-[8px] py-0 has-[>svg]:px-[8px] text-[12px] font-medium text-foreground hover:bg-surface hover:text-foreground focus-visible:border-border data-[state=open]:border-primary dark:hover:bg-surface"
