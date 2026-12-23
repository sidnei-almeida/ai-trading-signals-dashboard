/**
 * Download current Yahoo Finance bars to data/market/prices.csv, for local work
 * without a database. Production is refreshed by /api/refresh-market-data.
 *
 *   npm run data:refresh
 */

import { mkdirSync, writeFileSync } from "fs";

import { RL_TICKERS } from "../src/lib/constants";
import { MARKET_DIR, PRICES_CSV_PATH } from "../src/lib/market-csv";
import { downloadBars } from "../src/lib/market-refresh";

const FIELDS = ["open", "high", "low", "close", "volume"] as const;

async function main() {
  const { rows, missingDates } = await downloadBars();
  const header = RL_TICKERS.flatMap((t) => FIELDS.map((f) => `${t.toLowerCase()}_${f}`));
  const lines = rows.map((row) =>
    [row.date, ...RL_TICKERS.flatMap((t) => FIELDS.map((f) => row.ohlcv[t][f]))].join(","),
  );

  mkdirSync(MARKET_DIR, { recursive: true });
  writeFileSync(PRICES_CSV_PATH, [["date", ...header].join(","), ...lines].join("\n") + "\n");

  console.log(`${rows.length} days, ${rows[0].date} to ${rows[rows.length - 1].date}`);
  if (missingDates.length) console.log(`No prices yet for ${missingDates.join(", ")}`);
}

void main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
