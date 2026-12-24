"use client";

import type { ReactElement } from "react";
import { ResponsiveContainer } from "recharts";

import { cn } from "@/lib/utils";

/**
 * `ResponsiveContainer` with its resize handler throttled.
 *
 * Collapsing the sidebar animates its width over 300ms, and the sidebar is a
 * flex sibling of the page content, so every chart is resized on every frame of
 * that animation. Recharts re-renders the entire SVG per resize, which drops
 * the animation to a few frames per second once a chart holds a few thousand
 * points. Throttling collapses that burst into one or two renders while leaving
 * the initial layout measurement synchronous.
 */
export const CHART_RESIZE_THROTTLE_MS = 200;

/** Fills the height left in a flex column; `className` sets the minimum. */
export function ChartFrame({
  children,
  className,
}: {
  children: ReactElement;
  className?: string;
}) {
  return (
    <div className={cn("chart-frame relative w-full grow", className)}>
      {/* Out of flow, so the chart follows the card and never stretches it. */}
      <div className="absolute inset-0">
        <ResponsiveContainer
          width="100%"
          height="100%"
          debounce={CHART_RESIZE_THROTTLE_MS}
        >
          {children}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
