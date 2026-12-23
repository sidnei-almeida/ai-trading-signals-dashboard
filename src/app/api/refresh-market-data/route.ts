import { handleSchedule } from "@vercel/schedules";

import { hasDatabase } from "@/lib/db/client";
import { refreshedWithin, replaceMarketBars } from "@/lib/db/market-repo";
import { downloadBars } from "@/lib/market-refresh";

export const maxDuration = 60;

/**
 * Replace `market_bars` with a fresh Yahoo Finance download.
 *
 * Private: only Vercel Schedules can invoke it (see `schedules` in vercel.json).
 * It runs after the US close, and again four hours later in case Yahoo was
 * unavailable. The second run stops here when the first one worked. A failed run
 * throws before writing, so the stored bars stay as they were.
 */
export const POST = handleSchedule(async () => {
  if (hasDatabase() && (await refreshedWithin(3))) {
    console.log("[market-refresh] already refreshed; nothing to do");
    return;
  }

  const { rows, missingDates } = await downloadBars();
  const last = rows[rows.length - 1].date;
  const gaps = missingDates.length ? `, no prices yet for ${missingDates.join(", ")}` : "";

  // Preview deployments have no database: they only prove the download works.
  const written = hasDatabase() ? await replaceMarketBars(rows) : 0;
  console.log(`[market-refresh] ${rows.length} days to ${last}, ${written} bars stored${gaps}`);
});
