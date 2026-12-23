"use client";

import { useMarketWatch } from "@/hooks/use-market-watch";
import { describeCoverage, isStale } from "@/lib/data-freshness";
import { dataSourceDisplayLabel } from "@/lib/market-watch";
import { cn } from "@/lib/utils";

export function DataSourceStatusStrip() {
  const m = useMarketWatch();

  if (!m.ready) {
    return (
      <div className="data-source-panel text-xs text-[var(--wasabi-dim)]">
        Loading market data status…
      </div>
    );
  }

  const lastDate = m.data.price_history[m.data.price_history.length - 1]?.Date;
  const stale = !lastDate || isStale(lastDate);

  return (
    <div className="data-source-panel">
      <p className="data-source-title">Data source status</p>
      <div className="data-source-grid">
        <div>
          <p className="ds-col-label">Active source</p>
          <p className="ds-col-value">{dataSourceDisplayLabel(m.data.data_source)}</p>
        </div>
        <div>
          <p className="ds-col-label">Latest bar</p>
          <p className={cn("ds-col-value", stale ? "muted" : "positive")}>
            {lastDate ? describeCoverage(lastDate) : "—"}
          </p>
        </div>
        <div>
          <p className="ds-col-label">Refresh</p>
          <p className="ds-col-value muted">Weekdays, after the US close</p>
        </div>
        <div>
          <p className="ds-col-label">External calls</p>
          <p className="ds-col-value muted">None at runtime</p>
        </div>
      </div>
      <p className="data-source-note">
        Prices are adjusted for splits and dividends, the same series the policy was trained on.
      </p>
    </div>
  );
}
