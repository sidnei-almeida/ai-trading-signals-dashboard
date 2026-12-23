import { NextResponse } from "next/server";

import { hasDatabase } from "@/lib/db/client";
import {
  dataSourceFromLabel,
  getMarketBarsSummary,
  loadMarketCloses,
} from "@/lib/db/market-repo";
import { MARKET_DATA_MISSING_MESSAGE, RL_TICKERS } from "@/lib/constants";
import { loadMarketData, type MarketPricesPayload } from "@/lib/market-csv";

/**
 * Daily closes for the replay and the portfolio analytics. Open, high, low and
 * volume stay on the server: no screen shows them, and they were 80% of the
 * download. Served from Postgres once the dashboard boot has
 * synced it; falls back to the CSV path when no database is configured or the
 * table is still empty.
 */
async function loadPayload(): Promise<MarketPricesPayload> {
  if (hasDatabase()) {
    try {
      const [rows, summary] = await Promise.all([
        loadMarketCloses(),
        getMarketBarsSummary(),
      ]);
      if (rows.length > 0) {
        return {
          source: "Neon Postgres (market_bars)",
          dataSource: dataSourceFromLabel(summary.source),
          tickers: [...RL_TICKERS],
          rows,
        };
      }
    } catch (error) {
      console.warn("[market-data] Postgres unavailable, falling back to CSV:", error);
    }
  }
  const csv = await loadMarketData();
  return { ...csv, rows: csv.rows.map(({ date, prices }) => ({ date, prices })) };
}

export async function GET() {
  const payload = await loadPayload();

  if (payload.rows.length === 0) {
    return NextResponse.json(
      {
        error: MARKET_DATA_MISSING_MESSAGE,
        source: payload.source,
        tickers: [],
        rows: [],
      },
      { status: 404 },
    );
  }

  return NextResponse.json(payload);
}

export const dynamic = "force-dynamic";
