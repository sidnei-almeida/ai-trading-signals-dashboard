"use client";

import { MetricTile } from "@/components/dashboard/metric-tile";
import { Panel } from "@/components/dashboard/panel";
import { Disclosure } from "@/components/ui/disclosure";
import { ScrollArea } from "@/components/ui/scroll-area";
import { RL_TICKERS } from "@/lib/constants";
import { latestPrices } from "@/lib/dashboard-math";
import { formatCurrency, formatNumber } from "@/lib/format";
import { useDashboardStore } from "@/store/dashboard-store";
import type { ObservationVector } from "@/types/rl-trading";

const SHARE_LABELS = [
  "AAPL shares",
  "MSFT shares",
  "GOOGL shares",
  "AMZN shares",
  "NVDA shares",
] as const;

const VECTOR_LABELS = [
  "Cash balance",
  ...SHARE_LABELS,
  "AAPL price",
  "MSFT price",
  "GOOGL price",
  "AMZN price",
  "NVDA price",
];

export function PolicyObservationCard({
  observation,
}: {
  observation: ObservationVector;
}) {
  const { dashboard, lastPrediction, settings } = useDashboardStore();
  const data = dashboard?.data;
  const dataFetchedAt = dashboard?.fetchedAt;

  if (!data) {
    return (
      <Panel title="Observation Snapshot" bodyClassName="p-3">
        <p className="text-xs text-zinc-500">Loading…</p>
      </Panel>
    );
  }

  const prices = latestPrices(data);
  const cash = observation[0];
  const totalShares = observation.slice(1, 6).reduce((s, v) => s + v, 0);
  const updatedAt = lastPrediction?.fetchedAt ?? dataFetchedAt;
  const requestReady = observation.length === 11;

  return (
    <Panel
      title="Observation Snapshot"
      subtitle="Structured input · POST /predict"
      bodyClassName="flex flex-col justify-between gap-3 p-3"
    >
      <div className="grid grow auto-rows-fr grid-cols-2 gap-2">
        <MetricTile label="Cash balance" value={formatCurrency(cash)} />
        <MetricTile label="Total shares" value={formatNumber(totalShares)} />
        <MetricTile
          label="Request body"
          value={`${requestReady ? "Ready" : "Incomplete"} · ${observation.length} values`}
          tone={requestReady ? "text-emerald-400/90" : "text-amber-400/90"}
        />
        <MetricTile
          label="Last updated"
          value={updatedAt ? new Date(updatedAt).toLocaleString() : "—"}
        />
      </div>

      <div className="flex grow flex-col">
        <p className="mb-1.5 text-[10px] font-medium uppercase tracking-wide text-zinc-500">
          Latest prices
        </p>
        <div className="flex grow flex-wrap gap-2 sm:grid sm:auto-rows-fr sm:grid-cols-5">
          {RL_TICKERS.map((ticker) => (
            <MetricTile
              key={ticker}
              className="grow basis-[30%]"
              label={ticker}
              value={formatCurrency(prices[ticker])}
            />
          ))}
        </div>
      </div>

      <Disclosure
        title="Raw observation"
        className="border-t border-zinc-800/70 pt-2"
        triggerClassName="text-[10px] font-medium tracking-wide text-zinc-500"
      >
        <ScrollArea className="mt-2" viewportClassName="max-h-36">
          <ul className="space-y-0.5 pr-3">
            {observation.map((val, i) => (
              <li
                key={VECTOR_LABELS[i]}
                className="flex justify-between gap-3 font-mono text-[10px]"
              >
                <span className="text-zinc-500">
                  [{i}] {VECTOR_LABELS[i]}
                </span>
                <span className="text-zinc-300">{formatNumber(val)}</span>
              </li>
            ))}
          </ul>
        </ScrollArea>
        <ScrollArea orientation="horizontal" className="mt-2 rounded bg-zinc-950/80">
          <pre className="p-2 font-mono text-[10px] leading-relaxed text-zinc-500">
            {JSON.stringify({ observation: [...observation] }, null, 2)}
          </pre>
        </ScrollArea>
        <p className="mt-1 text-[10px] text-zinc-600">
          Cash override: {formatCurrency(settings.startingCash * 0.1)} (demo floor)
        </p>
      </Disclosure>
    </Panel>
  );
}
