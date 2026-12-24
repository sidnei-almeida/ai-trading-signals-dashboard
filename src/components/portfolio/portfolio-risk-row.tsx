"use client";

import { DrawdownChart } from "@/components/charts/drawdown-chart";
import { ReturnDistributionChart } from "@/components/charts/return-distribution-chart";
import { Panel } from "@/components/dashboard/panel";
import { MetricTile } from "@/components/dashboard/metric-tile";
import { usePortfolioAnalytics } from "@/hooks/use-portfolio-analytics";
import { formatPercent } from "@/lib/format";

export function PortfolioRiskRow() {
  const a = usePortfolioAnalytics();
  if (!a.ready) return null;

  return (
    <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-3">
      <Panel
        title="Drawdown Analysis"
        subtitle="Peak-to-trough · paper portfolio"
        bodyClassName="flex flex-col"
      >
        <div className="mb-2 grid grid-cols-3 gap-2 text-[10px]">
          <Metric label="Max DD" value={formatPercent(a.drawdown.maxDrawdown)} tone="text-red-400" />
          <Metric label="Current DD" value={formatPercent(a.drawdown.currentDrawdown)} />
          <Metric
            label="Worst date"
            value={a.drawdown.worstDate ?? `#${a.drawdown.maxDrawdownIndex}`}
            mono={false}
          />
        </div>
        <DrawdownChart series={a.drawdown.series} />
      </Panel>

      <Panel
        title="Return Distribution"
        subtitle="Period-over-period returns"
        bodyClassName="flex flex-col"
      >
        <div className="mb-2 grid grid-cols-2 gap-2 text-[10px]">
          <Metric label="Avg period" value={formatPercent(a.returnDist.averageReturn)} />
          <Metric label="Positive %" value={formatPercent(a.returnDist.positivePct)} tone="text-emerald-400" />
          <Metric label="Negative %" value={formatPercent(a.returnDist.negativePct)} tone="text-red-400/90" />
          <Metric label="Best / Worst" value={`${formatPercent(a.returnDist.bestPeriod)} / ${formatPercent(a.returnDist.worstPeriod)}`} />
        </div>
        <ReturnDistributionChart dist={a.returnDist} />
      </Panel>

      <Panel
        title="Risk Metrics"
        subtitle="Derived from paper portfolio history"
        className="h-full"
        bodyClassName="flex h-full min-h-0 flex-col gap-3.5"
      >
        <div className="grid grow auto-rows-fr grid-cols-2 gap-2">
          <MetricTile
            label="Volatility"
            value={formatPercent(a.risk.volatility)}
          />
          <MetricTile
            label="Win rate"
            value={formatPercent(a.risk.positivePeriodRatio)}
            tone={
              a.risk.positivePeriodRatio > 0.5
                ? "text-emerald-400"
                : "text-zinc-200"
            }
          />
          <MetricTile
            label="Max drawdown"
            value={formatPercent(a.risk.maxDrawdown)}
            tone="text-red-400/90"
          />
          <MetricTile
            label="Downside vol."
            value={formatPercent(a.risk.downsideVolatility)}
          />
          <MetricTile
            label="Best period"
            value={formatPercent(a.risk.bestPeriod)}
            tone="text-emerald-400"
          />
          <MetricTile
            label="Worst period"
            value={formatPercent(a.risk.worstPeriod)}
            tone="text-red-400/90"
          />
        </div>
        <p className="shrink-0 border-t border-zinc-800/70 pt-2.5 text-[10px] leading-snug text-zinc-600">
          Research metrics only — not live risk management or investment advice.
        </p>
      </Panel>
    </div>
  );
}

function Metric({
  label,
  value,
  tone,
  mono = true,
}: {
  label: string;
  value: string;
  tone?: string;
  mono?: boolean;
}) {
  return (
    <div>
      <p className="text-zinc-500">{label}</p>
      <p className={`mt-0.5 text-xs ${mono ? "font-mono" : ""} ${tone ?? "text-zinc-200"}`}>
        {value}
      </p>
    </div>
  );
}
