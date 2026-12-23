import { cn } from "@/lib/utils";

/** Labelled value in a box. In a grid with `auto-rows-fr` it fills its cell. */
export function MetricTile({
  label,
  value,
  tone,
  className,
}: {
  label: string;
  value: React.ReactNode;
  tone?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col justify-center rounded-md border border-zinc-800/60 bg-zinc-950/50 px-3 py-2",
        className,
      )}
    >
      <p className="text-[10px] text-zinc-500">{label}</p>
      <p className={cn("mt-0.5 break-words font-mono text-sm font-medium", tone ?? "text-zinc-200")}>
        {value}
      </p>
    </div>
  );
}
