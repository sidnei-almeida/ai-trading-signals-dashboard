import { RL_TICKERS } from "@/lib/constants";
import type { OhlcvBar } from "@/lib/market-csv";
import type { Ticker } from "@/types/rl-trading";

const START_DATE = "2015-01-01";
const TIMEOUT_MS = 15_000;
const NEW_YORK_DATE = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" });

export class YahooError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "YahooError";
  }
}

/** A trading day Yahoo lists but has not published prices for yet is `null`. */
export type TickerBars = Map<string, OhlcvBar | null>;

interface ChartResponse {
  chart?: {
    result?: Array<{
      timestamp?: number[];
      indicators?: {
        quote?: Array<Record<keyof OhlcvBar, Array<number | null>>>;
        adjclose?: Array<{ adjclose: Array<number | null> }>;
      };
    }> | null;
  };
}

/**
 * Daily bars by New York date, adjusted for splits and dividends.
 *
 * Yahoo adjusts only the close for dividends. Open, high and low are scaled by
 * the same ratio, which is what yfinance's `auto_adjust` did for the training
 * data.
 */
export function parseYahooChart(body: unknown): TickerBars {
  const result = (body as ChartResponse).chart?.result?.[0];
  const quote = result?.indicators?.quote?.[0];
  const adjusted = result?.indicators?.adjclose?.[0]?.adjclose;
  if (!result?.timestamp || !quote || !adjusted) {
    throw new YahooError("Unexpected response shape.");
  }

  const bars: TickerBars = new Map();
  result.timestamp.forEach((seconds, i) => {
    const date = NEW_YORK_DATE.format(seconds * 1000);
    const { open, high, low, close, volume } = quote;
    const [o, h, l, c, adj] = [open[i], high[i], low[i], close[i], adjusted[i]];
    if (o == null || h == null || l == null || c == null || adj == null) {
      bars.set(date, null);
      return;
    }
    const ratio = adj / c;
    bars.set(date, {
      open: o * ratio,
      high: h * ratio,
      low: l * ratio,
      close: adj,
      volume: volume[i] ?? 0,
    });
  });
  return bars;
}

async function fetchTicker(ticker: Ticker): Promise<TickerBars> {
  const params = new URLSearchParams({
    period1: String(Date.parse(START_DATE) / 1000),
    period2: String(Math.floor(Date.now() / 1000)),
    interval: "1d",
    includeAdjustedClose: "true",
  });
  const response = await fetch(
    `https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?${params}`,
    {
      cache: "no-store",
      headers: { "User-Agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    },
  );
  if (!response.ok) {
    throw new YahooError(`HTTP ${response.status} for ${ticker}.`);
  }
  return parseYahooChart(await response.json());
}

/** The full history of every ticker: five requests. */
export async function fetchYahooBars(): Promise<Record<Ticker, TickerBars>> {
  const all = await Promise.all(RL_TICKERS.map(fetchTicker));
  const out = {} as Record<Ticker, TickerBars>;
  RL_TICKERS.forEach((ticker, i) => {
    out[ticker] = all[i];
  });
  return out;
}
