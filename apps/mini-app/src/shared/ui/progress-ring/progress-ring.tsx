const RADIUS = 7
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

/** A small ring filled to `value` (0 to 1), e.g. how full a context window is. */
export function ProgressRing({ value }: { value: number }) {
  const filled = Math.min(1, Math.max(0, value))

  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" className="flex-none -rotate-90" data-value={filled}>
      <circle cx="9" cy="9" r={RADIUS} fill="none" strokeWidth="2.5" className="stroke-muted" />
      <circle
        cx="9"
        cy="9"
        r={RADIUS}
        fill="none"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray={CIRCUMFERENCE}
        strokeDashoffset={CIRCUMFERENCE * (1 - filled)}
        className="stroke-danger"
      />
    </svg>
  )
}
