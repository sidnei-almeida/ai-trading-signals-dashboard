import { TRAINING_END_DATE } from "@/lib/constants";
import type {
  DashboardData,
  HistoricalChartSnapshot,
  LiveReplayPoint,
} from "@/types/rl-trading";

export type RangeKey = "30d" | "90d" | "365d" | "unseen" | "all";

export const RANGE_LABELS: Record<RangeKey, string> = {
  "30d": "30d",
  "90d": "90d",
  "365d": "365d",
  unseen: "Unseen",
  all: "All",
};

const RANGE_BARS: Partial<Record<RangeKey, number>> = {
  "30d": 30,
  "90d": 90,
  "365d": 365,
};

/** Index of the first bar the policy was not trained on, or -1 if none. */
export function firstUnseenIndex(dates: string[]): number {
  return dates.findIndex((date) => date > TRAINING_END_DATE);
}

/** "unseen" is offered only when that backtest exists, never as a fallback. */
export function availableRanges(
  ranges: RangeKey[],
  outOfSample: DashboardData["out_of_sample"] | undefined,
): RangeKey[] {
  return outOfSample ? ranges : ranges.filter((range) => range !== "unseen");
}

export interface ChartView {
  chart: HistoricalChartSnapshot;
  /** Live points inside the view, re-indexed to `chart`. */
  live: LiveReplayPoint[];
  /** Index of the view's first bar in the full series. */
  start: number;
}

/**
 * What to draw for a range.
 *
 * "unseen" is a separate backtest, not a slice: by 2023 the buy & hold leg of
 * the full run is mostly NVDA, so comparing from there would pit the agent
 * against eight years of drift. Both restart from equal cash instead. The live
 * session belongs to the full run and has no counterpart there.
 */
export function viewRange(
  full: HistoricalChartSnapshot,
  live: LiveReplayPoint[],
  outOfSample: DashboardData["out_of_sample"] | undefined,
  range: RangeKey,
): ChartView {
  if (range === "unseen" && outOfSample) {
    const start = outOfSample.start_index;
    return {
      chart: {
        agent_history: outOfSample.agent_history,
        benchmark_history: outOfSample.benchmark_history,
        dates: full.dates.slice(start),
      },
      live: [],
      start,
    };
  }

  const bars = RANGE_BARS[range];
  const start = bars ? Math.max(0, full.dates.length - bars) : 0;
  if (start === 0) return { chart: full, live, start };

  return {
    chart: {
      agent_history: full.agent_history.slice(start),
      benchmark_history: full.benchmark_history.slice(start),
      dates: full.dates.slice(start),
    },
    live: live
      .filter((p) => p.index >= start)
      .map((p) => ({ ...p, index: p.index - start })),
    start,
  };
}
