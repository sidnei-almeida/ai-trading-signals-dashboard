import { createHash } from "crypto";

import { getSql } from "@/lib/db/client";
import { RL_TICKERS } from "@/lib/constants";
import type { BacktestBar } from "@/lib/ppo/backtest";
import type { AllocationWeights, DataSource } from "@/types/rl-trading";

/** Points per statement — keeps each HTTP request to Neon a sane size. */
const INSERT_CHUNK = 5000;

/**
 * Bump when the simulation itself changes, so stored curves from the previous
 * logic are not served. 2: training ticker order, fees on every leg.
 */
const SIMULATION_REVISION = 2;

/** Every new trading day makes a new run; older ones are only a cache. */
const RUNS_TO_KEEP = 5;

export interface BacktestRunInput {
  fingerprint: string;
  modelSha256: string;
  dataSource: DataSource;
  startingCash: number;
  transactionCost: number;
  currentAllocation: AllocationWeights;
  dates: string[];
  agentHistory: number[];
  benchmarkHistory: number[];
}

export interface StoredBacktestRun {
  id: number;
  fingerprint: string;
  dataSource: DataSource;
  startingCash: number;
  transactionCost: number;
  currentAllocation: AllocationWeights;
  computedAt: string;
  dates: string[];
  agentHistory: number[];
  benchmarkHistory: number[];
}

function toIsoDate(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

/**
 * Identity of a backtest: anything that changes the curves belongs here, so a
 * matching row can be served instead of re-running the policy.
 */
export function backtestFingerprint(parts: {
  modelSha256: string;
  dataSource: string;
  startingCash: number;
  transactionCost: number;
  bars: BacktestBar[];
}): string {
  // Hash the prices, not just the date range: a dividend rescales the history
  // without adding or removing a single bar.
  const hash = createHash("sha256");
  for (const bar of parts.bars) {
    hash.update(`${bar.date}:${RL_TICKERS.map((t) => bar.prices[t]).join(",")};`);
  }

  return [
    `v${SIMULATION_REVISION}`,
    parts.modelSha256.slice(0, 16),
    parts.dataSource,
    parts.startingCash,
    parts.transactionCost,
    parts.bars.length,
    hash.digest("hex").slice(0, 16),
  ].join("|");
}

export async function findBacktestRun(
  fingerprint: string,
): Promise<StoredBacktestRun | null> {
  const sql = getSql();

  // Aggregating the curves server-side keeps this to a single round trip and
  // avoids shipping the run metadata once per point.
  const rows = (await sql`
    select
      r.id,
      r.fingerprint,
      r.data_source,
      r.starting_cash,
      r.transaction_cost,
      r.current_allocation,
      r.computed_at,
      array_agg(p.bar_date        order by p.idx) as dates,
      array_agg(p.agent_value     order by p.idx) as agent_values,
      array_agg(p.benchmark_value order by p.idx) as benchmark_values
    from backtest_runs r
    join backtest_points p on p.run_id = r.id
    where r.fingerprint = ${fingerprint}
    group by r.id
    limit 1
  `) as Array<{
    id: number;
    fingerprint: string;
    data_source: string;
    starting_cash: number;
    transaction_cost: number;
    current_allocation: AllocationWeights;
    computed_at: unknown;
    dates: unknown[];
    agent_values: unknown[];
    benchmark_values: unknown[];
  }>;

  const run = rows[0];
  if (!run || run.dates.length === 0) return null;

  return {
    id: run.id,
    fingerprint: run.fingerprint,
    dataSource: run.data_source as DataSource,
    startingCash: Number(run.starting_cash),
    transactionCost: Number(run.transaction_cost),
    currentAllocation: run.current_allocation,
    computedAt: new Date(run.computed_at as string).toISOString(),
    dates: run.dates.map(toIsoDate),
    agentHistory: run.agent_values.map(Number),
    benchmarkHistory: run.benchmark_values.map(Number),
  };
}

/**
 * Store a run and its curve in one transaction. Two visitors can compute the
 * same run at once: the second waits on the first one's row, then replaces it.
 */
export async function saveBacktestRun(input: BacktestRunInput): Promise<void> {
  const sql = getSql();
  const { dates, agentHistory, benchmarkHistory } = input;

  if (dates.length === 0) {
    throw new Error("Refusing to store a backtest run with no points.");
  }

  const upsertRun = sql`
    insert into backtest_runs (
      fingerprint, model_sha256, data_source, starting_cash, transaction_cost,
      first_date, last_date, bar_count,
      final_agent_value, final_benchmark_value, current_allocation
    ) values (
      ${input.fingerprint},
      ${input.modelSha256},
      ${input.dataSource},
      ${input.startingCash},
      ${input.transactionCost},
      ${dates[0]},
      ${dates[dates.length - 1]},
      ${dates.length},
      ${agentHistory[agentHistory.length - 1]},
      ${benchmarkHistory[benchmarkHistory.length - 1]},
      ${JSON.stringify(input.currentAllocation)}
    )
    on conflict (fingerprint) do update set
      computed_at           = now(),
      current_allocation    = excluded.current_allocation,
      final_agent_value     = excluded.final_agent_value,
      final_benchmark_value = excluded.final_benchmark_value
  `;

  const clearPoints = sql`
    delete from backtest_points
    where run_id = (select id from backtest_runs where fingerprint = ${input.fingerprint})
  `;

  const statement = `
    insert into backtest_points (run_id, idx, bar_date, agent_value, benchmark_value)
    select r.id, i, d, a, b
    from backtest_runs r,
      unnest($2::int[], $3::date[], $4::float8[], $5::float8[]) as u(i, d, a, b)
    where r.fingerprint = $1`;

  const idx = dates.map((_, i) => i);
  const insertPoints = [];

  for (let start = 0; start < dates.length; start += INSERT_CHUNK) {
    const end = Math.min(start + INSERT_CHUNK, dates.length);
    insertPoints.push(
      sql.query(statement, [
        input.fingerprint,
        idx.slice(start, end),
        dates.slice(start, end),
        agentHistory.slice(start, end),
        benchmarkHistory.slice(start, end),
      ]),
    );
  }

  const prune = sql`
    delete from backtest_runs
    where id not in (
      select id from backtest_runs order by computed_at desc limit ${RUNS_TO_KEEP}
    )
  `;

  await sql.transaction([upsertRun, clearPoints, ...insertPoints, prune]);
}
