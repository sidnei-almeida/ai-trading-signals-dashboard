import { cn } from "@/lib/utils";

/** The filled part of a bar. `index` staggers the bars of one list. */
export function FillBar({
  percent,
  index = 0,
  className,
  style,
  ...props
}: React.ComponentProps<"div"> & { percent: number; index?: number }) {
  return (
    <div
      className={cn("fill-bar h-full rounded-sm", className)}
      style={
        {
          width: `${Math.min(100, Math.max(0, percent))}%`,
          "--i": index,
          ...style,
        } as React.CSSProperties
      }
      {...props}
    />
  );
}
