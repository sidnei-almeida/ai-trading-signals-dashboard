import { FillBar } from "@/components/dashboard/fill-bar";
import type { RiskLevel } from "@/lib/risk-metrics";
import { cn } from "@/lib/utils";

const fillTone: Record<RiskLevel, string> = {
  ok: "bg-emerald-500/70",
  near: "bg-[var(--earth)]",
  breach: "bg-[var(--negative)]",
};

export function UtilizationBar({
  utilization,
  status,
}: {
  utilization: number;
  status: RiskLevel;
}) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800/80">
      <FillBar percent={utilization * 100} className={cn("rounded-full", fillTone[status])} />
    </div>
  );
}
