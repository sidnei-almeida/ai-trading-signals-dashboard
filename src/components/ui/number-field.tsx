"use client"

import * as React from "react"
import { ChevronDownIcon, ChevronUpIcon } from "lucide-react"

import { Input } from "@/components/ui/input"
import { clampNumber, parseNumber } from "@/lib/number-input"
import { cn } from "@/lib/utils"

/**
 * Number input with our own step buttons, in place of `type="number"`.
 * Typing is a draft until Enter or blur, so a half-typed value never applies.
 */
function NumberField({
  value,
  onValueChange,
  min,
  max,
  step = 1,
  className,
  "aria-label": label,
}: {
  value: number
  onValueChange: (value: number) => void
  min: number
  max: number
  step?: number
  className?: string
  "aria-label": string
}) {
  const [draft, setDraft] = React.useState<string | null>(null)

  const apply = (next: number | null) => {
    setDraft(null)
    if (next === null) return
    const clamped = clampNumber(next, min, max)
    if (clamped !== value) onValueChange(clamped)
  }
  const stepBy = (amount: number) =>
    apply((parseNumber(draft ?? "") ?? value) + amount)

  const stepButton =
    "flex flex-1 items-center justify-center text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-40"

  return (
    <div className={cn("relative", className)}>
      <Input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        role="spinbutton"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={min}
        aria-valuemax={max}
        className="pr-8 font-mono text-xs md:text-xs"
        value={draft ?? String(value)}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          if (draft !== null) apply(parseNumber(draft))
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && draft !== null) apply(parseNumber(draft))
          else if (e.key === "Escape") setDraft(null)
          else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault()
            stepBy(e.key === "ArrowUp" ? step : -step)
          }
        }}
      />
      <div className="absolute inset-y-px right-px flex w-6 flex-col overflow-hidden rounded-r-[calc(var(--radius-lg)-1px)] border-l border-input">
        <button
          type="button"
          tabIndex={-1}
          aria-label={`Increase ${label}`}
          className={stepButton}
          disabled={value >= max}
          // Keeps focus in the input, so its blur does not apply the draft first.
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => stepBy(step)}
        >
          <ChevronUpIcon className="size-3" />
        </button>
        <button
          type="button"
          tabIndex={-1}
          aria-label={`Decrease ${label}`}
          className={cn(stepButton, "border-t border-input")}
          disabled={value <= min}
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => stepBy(-step)}
        >
          <ChevronDownIcon className="size-3" />
        </button>
      </div>
    </div>
  )
}

export { NumberField }
