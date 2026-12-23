import { firstUnseenIndex } from "@/lib/chart-range";
import { INITIAL_BALANCE, TRANSACTION_COST } from "@/lib/constants";
import { hasDatabase } from "@/lib/db/client";
import {
  backtestFingerprint,
  findBacktestRun,
  saveBacktestRun,
} from "@/lib/db/backtest-repo";
import {
  dataSourceFromLabel,
  getMarketBarsSummary,
  loadMarketCloses,
  upsertMarketBars,
} from "@/lib/db/market-repo";
import { loadMarketData } from "@/lib/market-csv";
import { runPpoBacktest, type BacktestBar } from "@/lib/ppo/backtest";
import { PPO_MODEL_INFO } from "@/lib/ppo/policy";
import type { DashboardData, DataSource } from "@/types/rl-trading";

export interface DashboardSyncResult {
  data: DashboardData;
  /** Where the served payload came from. */
  storage: "postgres" | "in_process";
  /** Bars written to Postgres on this call (0 when already current). */
  barsWritten: number;
  /** True when the PPO backtest had to be recomputed rather than read back. */
  backtestComputed: boolean;
  barCount: number;
  computedAt: string | null;
}

/** About a thousand policy evaluations, so cheap enough not to store. */
function outOfSampleBacktest(
  bars: BacktestBar[],
  startingCash: number,
): DashboardData["out_of_sample"] {
  const start = firstUnseenIndex(bars.map((bar) => bar.date));
  if (start < 0 || bars.length - start < 2) return undefined;
  const run = runPpoBacktest(bars.slice(start), startingCash);
  return {
    start_index: start,
    agent_history: run.agent_history,
    benchmark_history: run.benchmark_history,
  };
}

function toDashboardData(params: {
  dataSource: DataSource;
  startingCash: number;
  transactionCost: number;
  bars: BacktestBar[];
  agentHistory: number[];
  benchmarkHistory: number[];
  currentAllocation: DashboardData["current_allocation"];
}): DashboardData {
  return {
    tickers: ["AAPL", "MSFT", "GOOGL", "AMZN", "NVDA"],
    data_source: params.dataSource,
    initial_balance: params.startingCash,
    transaction_cost: params.transactionCost,
    current_allocation: params.currentAllocation,
    agent_history: params.agentHistory,
    benchmark_history: params.benchmarkHistory,
    price_history: params.bars.map((bar) => ({
      Date: bar.date,
      AAPL: bar.prices.AAPL,
      MSFT: bar.prices.MSFT,
      GOOGL: bar.prices.GOOGL,
      AMZN: bar.prices.AMZN,
      NVDA: bar.prices.NVDA,
    })),
    out_of_sample: outOfSampleBacktest(params.bars, params.startingCash),
  };
}

/**
 * Serve the dashboard from Postgres, which the daily Yahoo Finance job keeps
 * current (`scripts/refresh-market-data.py`).
 *
 * Called on every dashboard boot, but the writes are conditional: the CSV only
 * seeds an empty or older table, and the PPO backtest is recomputed only when no
 * stored run matches the current fingerprint (model, simulation revision, cash,
 * cost and the exact prices).
 *
 * Falls back to an in-process CSV run when no database is configured, so local
 * development and preview deploys still work without `NEON_POSTGRES`.
 */
export async function syncDashboardData(
  startingCash = INITIAL_BALANCE,
): Promise<DashboardSyncResult | null> {
  const csv = await loadMarketData();

  if (!hasDatabase()) {
    if (csv.rows.length === 0) return null;
    const backtest = runPpoBacktest(csv.rows, startingCash);
    return {
      data: toDashboardData({
        dataSource: csv.dataSource,
        startingCash,
        transactionCost: TRANSACTION_COST,
        bars: csv.rows,
        agentHistory: backtest.agent_history,
        benchmarkHistory: backtest.benchmark_history,
        currentAllocation: backtest.current_allocation,
      }),
      storage: "in_process",
      barsWritten: 0,
      backtestComputed: true,
      barCount: csv.rows.length,
      computedAt: new Date().toISOString(),
    };
  }

  // 1 — what Postgres already holds. This is the served source of truth, and
  // comparing it to the CSV is also the freshness check, so the common case
  // costs one query rather than a separate count.
  let bars = await loadMarketCloses();

  const csvLast = csv.rows[csv.rows.length - 1]?.date ?? null;
  const storedLast = bars[bars.length - 1]?.date ?? null;

  // 2 — the CSV is a seed, not a mirror. Write it only when the table is empty
  // or the file genuinely reaches further than what is stored; otherwise a
  // database already carrying fresher bars from the daily job would be
  // rewritten with the bundled snapshot on every single boot.
  const needsSeed =
    csv.rows.length > 0 &&
    (storedLast === null || (csvLast !== null && csvLast > storedLast));

  let barsWritten = 0;
  if (needsSeed) {
    barsWritten = await upsertMarketBars(csv.rows, csv.source);
    bars = await loadMarketCloses();
  }

  if (bars.length === 0) return null;

  const { source } = await getMarketBarsSummary();
  const dataSource = dataSourceFromLabel(source);

  const fingerprint = backtestFingerprint({
    modelSha256: PPO_MODEL_INFO.sha256,
    dataSource,
    startingCash,
    transactionCost: TRANSACTION_COST,
    bars,
  });

  // 3 — reuse the stored run when one matches, otherwise compute and store it.
  const existing = await findBacktestRun(fingerprint);
  if (existing && existing.dates.length === bars.length) {
    return {
      data: toDashboardData({
        dataSource: existing.dataSource,
        startingCash: existing.startingCash,
        transactionCost: existing.transactionCost,
        bars,
        agentHistory: existing.agentHistory,
        benchmarkHistory: existing.benchmarkHistory,
        currentAllocation: existing.currentAllocation,
      }),
      storage: "postgres",
      barsWritten,
      backtestComputed: false,
      barCount: bars.length,
      computedAt: existing.computedAt,
    };
  }

  const backtest = runPpoBacktest(bars, startingCash);

  await saveBacktestRun({
    fingerprint,
    modelSha256: PPO_MODEL_INFO.sha256,
    dataSource,
    startingCash,
    transactionCost: TRANSACTION_COST,
    currentAllocation: backtest.current_allocation,
    dates: bars.map((b) => b.date),
    agentHistory: backtest.agent_history,
    benchmarkHistory: backtest.benchmark_history,
  });

  return {
    data: toDashboardData({
      dataSource,
      startingCash,
      transactionCost: TRANSACTION_COST,
      bars,
      agentHistory: backtest.agent_history,
      benchmarkHistory: backtest.benchmark_history,
      currentAllocation: backtest.current_allocation,
    }),
    storage: "postgres",
    barsWritten,
    backtestComputed: true,
    barCount: bars.length,
    computedAt: new Date().toISOString(),
  };
}
