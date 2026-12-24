"use client"

import * as React from "react"
import { ChevronDownIcon } from "lucide-react"
import { Collapsible } from "radix-ui"

import { cn } from "@/lib/utils"

/** Expandable section, in place of the browser's `<details>`. */
function Disclosure({
  title,
  className,
  triggerClassName,
  children,
}: {
  title: string
  className?: string
  triggerClassName?: string
  children: React.ReactNode
}) {
  return (
    <Collapsible.Root data-slot="disclosure" className={className}>
      <Collapsible.Trigger
        className={cn(
          "group flex w-full cursor-pointer items-center justify-between gap-2 text-left uppercase transition-colors hover:text-foreground",
          triggerClassName
        )}
      >
        {title}
        <ChevronDownIcon className="size-3.5 shrink-0 transition-transform group-data-[state=open]:rotate-180" />
      </Collapsible.Trigger>
      <Collapsible.Content className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down">
        {children}
      </Collapsible.Content>
    </Collapsible.Root>
  )
}

export { Disclosure }
