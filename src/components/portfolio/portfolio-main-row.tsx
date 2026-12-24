"use client";

import { useState } from "react";

import { PerformanceChart } from "@/components/charts/performance-chart";
import { Panel } from "@/components/dashboard/panel";
import { usePortfolioAnalytics } from "@/hooks/use-portfolio-analytics";
import {
  availableRanges,
  RANGE_LABELS,
  viewRange,
  type RangeKey,
} from "@/lib/chart-range";
import { formatCurrency, formatPercent } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { useDashboardStore } from "@/store/dashboard-store";

const RANGES: RangeKey[] = ["90d", "365d", "unseen", "all"];

export function PortfolioMainRow() {
  const a = usePortfolioAnalytics();
  const outOfSample = useDashboardStore((s) => s.dashboard?.data?.out_of_sample);
  const [range, setRange] = useState<RangeKey>("all");
  if (!a.ready) return null;

  const view = viewRange(a.historical, a.liveReplayPoints, outOfSample, range);
  const agentReturn = calculateSliceReturn(view.chart.agent_history);

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_280px]">
      <Panel
        title="Portfolio Performance"
        subtitle="Paper portfolio vs Buy & Hold benchmark · Yahoo Finance"
        bodyClassName="flex min-h-0 flex-col"
        action={
          <div className="flex gap-1">
            {availableRanges(RANGES, outOfSample).map((r) => (
              <Button
                key={r}
                size="sm"
                variant={range === r ? "secondary" : "ghost"}
                className="h-6 px-2 text-[10px]"
                onClick={() => setRange(r)}
              >
                {RANGE_LABELS[r]}
              </Button>
            ))}
          </div>
        }
      >
        <div className="mb-2 flex flex-wrap gap-x-4 text-[11px]">
          <span className="text-zinc-500">
            Agent{" "}
            <span className={agentReturn >= 0 ? "text-emerald-400" : "text-red-400"}>
              {formatPercent(agentReturn)}
            </span>
          </span>
          <span className="text-zinc-500">
            Benchmark{" "}
            <span className="text-zinc-400">
              {formatPercent(calculateSliceReturn(view.chart.benchmark_history))}
            </span>
          </span>
        </div>
        <PerformanceChart
          key={range}
          historical={view.chart}
          liveReplay={view.live}
          className="min-h-[340px]"
        />
      </Panel>

      <Panel
        title="Performance Summary"
        subtitle="Paper portfolio analytics"
        bodyClassName="flex flex-col"
      >
        <dl className="flex grow flex-col text-[11px]">
          <SummaryRow label="Starting value" value={formatCurrency(a.startValue)} />
          <SummaryRow label="Ending value" value={formatCurrency(a.endValue)} />
          <SummaryRow label="Total return" value={formatPercent(a.agentReturn)} />
          <SummaryRow label="Benchmark return" value={formatPercent(a.benchmarkReturn)} />
          <SummaryRow
            label="Alpha"
            value={formatPercent(a.alpha)}
            tone={a.alpha >= 0 ? "text-emerald-400" : "text-red-400"}
          />
          <SummaryRow label="Max drawdown" value={formatPercent(a.drawdown.maxDrawdown)} />
          <SummaryRow label="Volatility (σ)" value={formatPercent(a.volatility)} />
          <SummaryRow label="Rebalance events" value={String(a.rebalanceEvents)} />
          <SummaryRow label="Operating mode" value={a.modeLabel} />
        </dl>
        {!a.hasLiveSession ? (
          <p className="mt-3 border-t border-zinc-800/80 pt-2 text-[10px] leading-snug text-zinc-500">
            Static backtest from historical data. Start agent on Overview for live paper
            replay.
          </p>
        ) : null}
      </Panel>
    </div>
  );
}

function SummaryRow({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: string;
}) {
  return (
    <div className="flex grow items-center justify-between gap-2 border-b border-zinc-800/60 py-1.5 last:border-b-0">
      <dt className="text-zinc-500">{label}</dt>
      <dd className={`font-mono text-zinc-200 ${tone ?? ""}`}>{value}</dd>
    </div>
  );
}

function calculateSliceReturn(series: number[]): number {
  if (series.length < 2 || !series[0]) return 0;
  return (series[series.length - 1] - series[0]) / series[0];
}
