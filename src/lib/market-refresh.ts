/**
 * Daily refresh of `market_bars` from Yahoo Finance.
 *
 * The whole history is downloaded every time, never just the latest days: each
 * dividend makes Yahoo rescale every earlier price, so appending new bars to an
 * old download would leave an artificial jump where the two meet. It costs five
 * requests, and visitors never trigger one: the site only reads Postgres.
 */

import { RL_TICKERS } from "@/lib/constants";
import type { MarketDataRow, OhlcvBar } from "@/lib/market-csv";
import { fetchYahooBars, YahooError, type TickerBars } from "@/lib/yahoo";
import type { Ticker } from "@/types/rl-trading";

const MIN_TRADING_DAYS = 2_900;
const MAX_INCOMPLETE_DAYS = 3;
/**
 * NVDA's largest daily move since 2015 is about 30%. Anything past this is a
 * split that was not adjusted, not a market move.
 */
const MAX_DAILY_MOVE = 0.45;
/** Yahoo reports a live, still-moving bar during the session. */
const SESSION_SETTLED = "16:30";
const RETRY_WAITS_MS = [3_000, 10_000];

export interface ValidatedBars {
  rows: MarketDataRow[];
  /** Trading days left out because a ticker has no price yet. */
  missingDates: string[];
}

export function newYorkClock(now = new Date()): { date: string; time: string } {
  const [date, time] = now
    .toLocaleString("sv-SE", { timeZone: "America/New_York" })
    .split(" ");
  return { date, time: time.slice(0, 5) };
}

/** Align the tickers into complete, settled days, or throw if unusable. */
export function validateBars(
  byTicker: Record<Ticker, TickerBars>,
  now = new Date(),
): ValidatedBars {
  for (const ticker of RL_TICKERS) {
    if (![...byTicker[ticker].values()].some(Boolean)) {
      throw new YahooError(`No prices for ${ticker}.`);
    }
  }

  const clock = newYorkClock(now);
  const dates = [...new Set(RL_TICKERS.flatMap((t) => [...byTicker[t].keys()]))]
    .filter((date) => date !== clock.date || clock.time >= SESSION_SETTLED)
    .sort();

  const rows: MarketDataRow[] = [];
  const missingDates: string[] = [];
  for (const date of dates) {
    const ohlcv = {} as Record<Ticker, OhlcvBar>;
    const prices = {} as Record<Ticker, number>;
    let complete = true;
    for (const ticker of RL_TICKERS) {
      const bar = byTicker[ticker].get(date);
      if (!bar) {
        complete = false;
        break;
      }
      if (![bar.open, bar.high, bar.low, bar.close].every((p) => p > 0)) {
        throw new YahooError(`Invalid price for ${ticker} on ${date}.`);
      }
      ohlcv[ticker] = bar;
      prices[ticker] = bar.close;
    }
    if (complete) rows.push({ date, prices, ohlcv });
    else missingDates.push(date);
  }

  if (missingDates.length > MAX_INCOMPLETE_DAYS) {
    throw new YahooError(`${missingDates.length} days are missing at least one ticker.`);
  }
  if (rows.length < MIN_TRADING_DAYS) {
    throw new YahooError(`Only ${rows.length} days, expected ${MIN_TRADING_DAYS}+.`);
  }
  for (let i = 1; i < rows.length; i++) {
    for (const ticker of RL_TICKERS) {
      const move = rows[i].prices[ticker] / rows[i - 1].prices[ticker] - 1;
      if (Math.abs(move) > MAX_DAILY_MOVE) {
        throw new YahooError(`Implausible move for ${ticker} on ${rows[i].date}.`);
      }
    }
  }

  return { rows, missingDates };
}

/**
 * Put back days the download lacks but the database has. Yahoo sometimes blanks
 * a day it already published, usually the previous one, for a few hours.
 *
 * The stored bar carries an older dividend adjustment, so it is rescaled by how
 * much the closest earlier day changed between the two downloads.
 */
export function restoreMissingDays(
  downloaded: ValidatedBars,
  stored: MarketDataRow[],
): ValidatedBars {
  const storedByDate = new Map(stored.map((row) => [row.date, row]));
  const rows = [...downloaded.rows];
  const missingDates: string[] = [];

  for (const date of downloaded.missingDates) {
    const kept = storedByDate.get(date);
    const anchor = downloaded.rows.findLast(
      (row) => row.date < date && storedByDate.has(row.date),
    );
    if (!kept || !anchor) {
      missingDates.push(date);
      continue;
    }

    const before = storedByDate.get(anchor.date)!;
    const ohlcv = {} as Record<Ticker, OhlcvBar>;
    const prices = {} as Record<Ticker, number>;
    for (const ticker of RL_TICKERS) {
      const scale = anchor.prices[ticker] / before.prices[ticker];
      const bar = kept.ohlcv[ticker];
      ohlcv[ticker] = {
        open: bar.open * scale,
        high: bar.high * scale,
        low: bar.low * scale,
        close: bar.close * scale,
        volume: bar.volume,
      };
      prices[ticker] = ohlcv[ticker].close;
    }
    rows.push({ date, prices, ohlcv });
  }

  rows.sort((a, b) => a.date.localeCompare(b.date));
  return { rows, missingDates };
}

export async function downloadBars(): Promise<ValidatedBars> {
  for (let attempt = 0; ; attempt++) {
    try {
      return validateBars(await fetchYahooBars());
    } catch (error) {
      if (attempt >= RETRY_WAITS_MS.length) throw error;
      console.warn(`[market-refresh] attempt ${attempt + 1} failed:`, error);
      await new Promise((resolve) => setTimeout(resolve, RETRY_WAITS_MS[attempt]));
    }
  }
}
