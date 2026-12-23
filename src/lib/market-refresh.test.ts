import assert from "node:assert/strict";
import { test } from "node:test";

import { RL_TICKERS } from "@/lib/constants";
import { restoreMissingDays, validateBars } from "@/lib/market-refresh";
import { parseYahooChart, type TickerBars } from "@/lib/yahoo";
import type { Ticker } from "@/types/rl-trading";

const DAY = 86_400_000;
const dates = Array.from({ length: 3_000 }, (_, i) =>
  new Date(Date.UTC(2015, 0, 2) + i * DAY).toISOString().slice(0, 10),
);
const lastDate = dates[dates.length - 1];
const bar = (price: number) => ({ open: price, high: price, low: price, close: price, volume: 1 });

function history(): Record<Ticker, TickerBars> {
  return Object.fromEntries(
    RL_TICKERS.map((t) => [t, new Map(dates.map((d) => [d, bar(100)]))]),
  ) as Record<Ticker, TickerBars>;
}
const evening = new Date(`${lastDate}T23:00:00Z`);

test("scales the whole bar by the dividend adjustment", () => {
  const chart = {
    chart: {
      result: [
        {
          // 14:30 UTC on 2026-12-21 and 22, the second one not published yet.
          timestamp: [1_797_863_400, 1_797_949_800],
          indicators: {
            quote: [
              { open: [98, null], high: [102, null], low: [96, null], close: [100, null], volume: [5, null] },
            ],
            adjclose: [{ adjclose: [50, null] }],
          },
        },
      ],
    },
  };
  assert.deepEqual(
    [...parseYahooChart(chart)],
    [
      ["2026-12-21", { open: 49, high: 51, low: 48, close: 50, volume: 5 }],
      ["2026-12-22", null],
    ],
  );
  assert.throws(() => parseYahooChart({ chart: { result: null } }), /Unexpected response/);
});

test("accepts a full history and drops a session still in progress", () => {
  assert.equal(validateBars(history(), evening).rows.length, 3_000);
  const midday = new Date(`${lastDate}T17:00:00Z`);
  assert.equal(validateBars(history(), midday).rows.length, 2_999);
});

test("reports a day Yahoo has not published, and refuses many of them", () => {
  const one = history();
  one.MSFT.set(dates[2_990], null);
  const result = validateBars(one, evening);
  assert.deepEqual(result.missingDates, [dates[2_990]]);
  assert.equal(result.rows.length, 2_999);

  const many = history();
  for (const date of dates.slice(10, 20)) many.AAPL.set(date, null);
  assert.throws(() => validateBars(many, evening), /10 days are missing/);
});

test("refuses unusable downloads", () => {
  const empty = history();
  empty.NVDA = new Map();
  assert.throws(() => validateBars(empty, evening), /No prices for NVDA/);

  const split = history();
  for (const date of dates.slice(2_000)) split.NVDA.set(date, bar(10));
  assert.throws(() => validateBars(split, evening), /Implausible move for NVDA/);

  const short = history();
  for (const t of RL_TICKERS) short[t] = new Map([...short[t]].slice(-500));
  assert.throws(() => validateBars(short, evening), /Only 500 days/);
});

test("keeps a stored day Yahoo blanked, on the new dividend scale", () => {
  const stored = validateBars(history(), evening).rows;

  // Same history after a dividend: every price is 2% lower, one day is gone.
  const next = history();
  for (const t of RL_TICKERS) for (const d of dates) next[t].set(d, bar(98));
  next.MSFT.set(dates[2_998], null);

  const fixed = restoreMissingDays(validateBars(next, evening), stored);
  assert.deepEqual(fixed.missingDates, []);
  assert.equal(fixed.rows.length, 3_000);
  assert.equal(fixed.rows[2_998].date, dates[2_998]);
  assert.ok(Math.abs(fixed.rows[2_998].prices.MSFT - 98) < 1e-9);

  const unknown = restoreMissingDays(validateBars(next, evening), []);
  assert.deepEqual(unknown.missingDates, [dates[2_998]]);
});
