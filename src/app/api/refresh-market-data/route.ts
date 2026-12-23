import { handleSchedule } from "@vercel/schedules";

import { hasDatabase } from "@/lib/db/client";
import { latestYahooDate, loadMarketBars, replaceMarketBars } from "@/lib/db/market-repo";
import { downloadBars, newYorkClock, restoreMissingDays } from "@/lib/market-refresh";

/** Three attempts of up to 15 s each, 13 s of waits, and the write. */
export const maxDuration = 120;

/**
 * Replace `market_bars` with a fresh Yahoo Finance download.
 *
 * It runs after the US close, and again four hours later in case Yahoo was
 * unavailable. The second run stops here once today's bar is stored. A failed
 * run throws before writing, so the stored bars stay as they were.
 */
const refresh = handleSchedule(async () => {
  if (hasDatabase() && (await latestYahooDate()) === newYorkClock().date) {
    console.log("[market-refresh] today's bar is already stored; nothing to do");
    return;
  }

  let bars = await downloadBars();
  let written = 0;
  // Preview deployments have no database: they only prove the download works.
  if (hasDatabase()) {
    if (bars.missingDates.length > 0) {
      bars = restoreMissingDays(bars, await loadMarketBars());
    }
    written = await replaceMarketBars(bars.rows);
  }

  const last = bars.rows[bars.rows.length - 1].date;
  const gaps = bars.missingDates.length
    ? `, no prices yet for ${bars.missingDates.join(", ")}`
    : "";
  console.log(
    `[market-refresh] ${bars.rows.length} days to ${last}, ${written} bars stored${gaps}`,
  );
});

export async function POST(request: Request): Promise<Response> {
  // On Vercel the schedule trigger in vercel.json keeps this route private.
  // Any other host would serve it to everyone.
  if (!process.env.VERCEL) return new Response(null, { status: 404 });
  return refresh(request);
}
