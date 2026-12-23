import assert from "node:assert/strict";
import { test } from "node:test";

import { availableRanges, firstUnseenIndex, viewRange } from "@/lib/chart-range";
import { describeCoverage, isStale } from "@/lib/data-freshness";

test("a holiday weekend is not stale, a stopped job is", () => {
  const today = new Date("2026-12-28T12:00:00Z");
  assert.equal(isStale("2026-12-24", today), false);
  assert.equal(isStale("2026-12-18", today), true);
  assert.equal(isStale("2024-12-31", today), true);
  assert.equal(describeCoverage("2026-12-27", today), "2026-12-27 · 1 day old");
});

test("the unseen range is its own backtest, other ranges are slices", () => {
  const dates = ["2022-12-27", "2022-12-28", "2022-12-29", "2022-12-30"];
  assert.equal(firstUnseenIndex(dates), 2);
  assert.equal(firstUnseenIndex(["2020-01-02"]), -1);

  const full = { dates, agent_history: [1, 2, 3, 4], benchmark_history: [1, 3, 5, 7] };
  const live = [{ index: 3, date: dates[3], agent: 4, benchmark: 7 }];
  const oos = { start_index: 2, agent_history: [100, 110], benchmark_history: [100, 105] };

  const unseen = viewRange(full, live, oos, "unseen");
  assert.deepEqual(unseen.chart.dates, ["2022-12-29", "2022-12-30"]);
  assert.deepEqual(unseen.chart.agent_history, [100, 110]);
  assert.deepEqual(unseen.live, []);

  assert.deepEqual(availableRanges(["unseen", "all"], oos), ["unseen", "all"]);
  assert.deepEqual(availableRanges(["unseen", "all"], undefined), ["all"]);

  const all = viewRange(full, live, oos, "all");
  assert.equal(all.chart, full);
  assert.equal(all.live, live);
});
