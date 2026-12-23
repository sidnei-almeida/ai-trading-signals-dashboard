import assert from "node:assert/strict";
import { test } from "node:test";

import { RL_TICKERS, TRAINING_END_DATE } from "@/lib/constants";
import { loadBundledSp500FromDisk } from "@/lib/market-csv";
import { runPpoBacktest } from "@/lib/ppo/backtest";
import { runPolicy } from "@/lib/ppo/policy";

const testSplit = loadBundledSp500FromDisk().filter((r) => r.date > TRAINING_END_DATE);
const last = (series: number[]) => series[series.length - 1];

// Final values printed by 03_Model_Training_and_Evaluation.ipynb in
// deep-rl-trading-agent. Feeding the network the app's ticker order instead of
// the training order gives $322,505.87 here.
test("reproduces the training notebook's backtest on unseen data", () => {
  assert.equal(testSplit.length, 504);
  const run = runPpoBacktest(testSplit, 100_000, { feeBasis: "net" });
  assert.ok(Math.abs(last(run.agent_history) - 324_964.19) < 1);
  assert.ok(Math.abs(last(run.benchmark_history) - 353_738.18) < 1);
});

test("charging every leg costs more than charging the net cash flow", () => {
  const net = last(runPpoBacktest(testSplit, 100_000, { feeBasis: "net" }).agent_history);
  const gross = last(runPpoBacktest(testSplit).agent_history);
  assert.ok(gross < net);
});

test("returns weights in app order, summing to one", () => {
  const { allocations } = runPolicy([100_000, 0, 0, 0, 0, 0, 100, 100, 100, 100, 100]);
  assert.equal(allocations.length, RL_TICKERS.length);
  assert.ok(Math.abs(allocations.reduce((a, b) => a + b, 0) - 1) < 1e-9);
});
