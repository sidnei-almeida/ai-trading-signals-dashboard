#!/usr/bin/env python3
"""Refresh the dashboard's daily bars from Yahoo Finance.

    python scripts/refresh-market-data.py                    # download + validate only
    python scripts/refresh-market-data.py --csv data/market/prices.csv
    python scripts/refresh-market-data.py --database         # replace market_bars in Neon

The PPO policy was trained on split- and dividend-adjusted closes from Yahoo
Finance, so this uses the same source and the same adjustment.

The whole history is downloaded every time, never just the latest days: each
dividend makes Yahoo rescale every earlier price, so appending new bars to an
old download would leave an artificial jump where the two meet. It costs about
ten requests per run, and visitors never trigger one: the site reads Postgres.

Nothing is written unless every ticker arrives complete and passes `validate`,
and the database write is a single transaction. A failed run leaves the
previous bars in place.
"""

from __future__ import annotations

import argparse
import os
import sys
import time
from datetime import datetime, time as clock
from pathlib import Path
from zoneinfo import ZoneInfo

import pandas as pd
import yfinance as yf

TICKERS = ["AAPL", "AMZN", "GOOGL", "MSFT", "NVDA"]
FIELDS = ["Open", "High", "Low", "Close", "Volume"]
START_DATE = "2015-01-01"
SOURCE = "Yahoo Finance (adjusted)"

NEW_YORK = ZoneInfo("America/New_York")
# Yahoo reports a live, still-moving bar during the session.
SESSION_SETTLED = clock(16, 30)

RETRY_WAITS_SECONDS = [30, 60, 120, 240]
MIN_TRADING_DAYS = 2_900
MAX_INCOMPLETE_DAYS = 3
# NVDA's largest daily move since 2015 is about 30%. Anything past this is a
# split that was not adjusted, not a market move.
MAX_DAILY_MOVE = 0.45


class RefreshError(RuntimeError):
    pass


def validate(raw: pd.DataFrame | None, now: datetime) -> pd.DataFrame:
    """Return complete, settled bars, or raise if the download is not usable."""
    if raw is None or raw.empty:
        raise RefreshError("Yahoo returned no data (rate limited or blocked).")

    wanted = pd.MultiIndex.from_product([FIELDS, TICKERS])
    missing = wanted.difference(raw.columns)
    if len(missing) > 0:
        raise RefreshError(f"Missing columns: {list(missing)[:5]}")

    bars = raw[wanted].sort_index()
    if bars.index.has_duplicates:
        raise RefreshError("Duplicate dates in the download.")

    if bars.index[-1].date() == now.date() and now.time() < SESSION_SETTLED:
        bars = bars.iloc[:-1]

    empty = [t for t in TICKERS if bars["Close"][t].isna().all()]
    if empty:
        raise RefreshError(f"No prices for {', '.join(empty)}.")

    complete = bars.dropna()
    dropped = len(bars) - len(complete)
    if dropped > MAX_INCOMPLETE_DAYS:
        raise RefreshError(f"{dropped} days are missing at least one ticker.")
    if len(complete) < MIN_TRADING_DAYS:
        raise RefreshError(f"Only {len(complete)} trading days, expected {MIN_TRADING_DAYS}+.")
    if (complete[["Open", "High", "Low", "Close"]] <= 0).any(axis=None):
        raise RefreshError("Found a price that is zero or negative.")

    moves = complete["Close"].pct_change().abs().max()
    if (moves > MAX_DAILY_MOVE).any():
        raise RefreshError(f"Implausible daily move: {moves.round(3).to_dict()}")

    return complete


def report_recent_gaps(bars: pd.DataFrame) -> None:
    """Name recent weekdays without a bar: a holiday, or Yahoo running late.

    Not an error. Yahoo sometimes publishes a day's bar a day late, and because
    every run downloads the full history the next one picks it up.
    """
    recent = pd.bdate_range(end=bars.index[-1], periods=8)
    gaps = [day.date().isoformat() for day in recent if day not in bars.index]
    if gaps:
        prefix = "::warning::" if os.environ.get("GITHUB_ACTIONS") else "note: "
        print(f"{prefix}No bar for {', '.join(gaps)} (holiday, or not published yet)")


def download() -> pd.DataFrame:
    attempts = len(RETRY_WAITS_SECONDS) + 1
    for attempt in range(1, attempts + 1):
        try:
            raw = yf.download(TICKERS, start=START_DATE, auto_adjust=True, progress=False)
            return validate(raw, datetime.now(NEW_YORK))
        except Exception as error:  # yfinance raises many unrelated types
            print(f"Attempt {attempt}/{attempts} failed: {error}", file=sys.stderr)
            if attempt == attempts:
                raise RefreshError("Yahoo Finance is unavailable; stored bars kept.") from error
            time.sleep(RETRY_WAITS_SECONDS[attempt - 1])
    raise AssertionError("unreachable")


def write_csv(bars: pd.DataFrame, path: Path) -> None:
    """Write the aligned file `src/lib/market-csv.ts` reads for local work."""
    columns = [(field, ticker) for ticker in TICKERS for field in FIELDS]
    out = bars[columns].copy()
    out.columns = [f"{ticker}_{field}".lower() for field, ticker in columns]
    out.index = out.index.strftime("%Y-%m-%d")
    path.parent.mkdir(parents=True, exist_ok=True)
    out.to_csv(path, index_label="date")
    print(f"Wrote {len(out)} days to {path}")


def write_database(bars: pd.DataFrame, url: str) -> None:
    import psycopg

    # Neon's pooled endpoint does not support prepared statements.
    with psycopg.connect(url, prepare_threshold=None) as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                "select count(distinct bar_date), max(bar_date) from market_bars"
            )
            stored_days, stored_last = cursor.fetchone()
            last = bars.index[-1].date()
            if stored_last and (last < stored_last or len(bars) < stored_days):
                raise RefreshError(
                    f"Download ({len(bars)} days to {last}) is behind the stored "
                    f"bars ({stored_days} days to {stored_last})."
                )

            cursor.execute(
                "create temp table incoming (like market_bars including defaults)"
                " on commit drop"
            )
            with cursor.copy(
                "copy incoming (ticker, bar_date, open, high, low, close, volume, source)"
                " from stdin"
            ) as copy:
                for ticker in TICKERS:
                    frame = bars.xs(ticker, axis=1, level=1)[FIELDS]
                    for date, *values in frame.itertuples():
                        copy.write_row(
                            (ticker, date.date(), *(float(v) for v in values), SOURCE)
                        )
            cursor.execute("delete from market_bars")
            cursor.execute("insert into market_bars select * from incoming")
            print(f"Stored {cursor.rowcount} bars ({stored_last} -> {last})")


def hours_since_refresh(url: str) -> float | None:
    import psycopg

    with psycopg.connect(url, prepare_threshold=None) as connection:
        row = connection.execute(
            "select extract(epoch from now() - max(updated_at)) / 3600"
            " from market_bars where source = %s",
            (SOURCE,),
        ).fetchone()
    return float(row[0]) if row and row[0] is not None else None


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--csv", type=Path, help="write the aligned OHLCV file here")
    parser.add_argument("--database", action="store_true", help="replace market_bars in Neon")
    parser.add_argument(
        "--skip-if-fresher-than",
        type=float,
        metavar="HOURS",
        help="with --database, do nothing when the last refresh is more recent than this",
    )
    args = parser.parse_args()

    url = os.environ.get("NEON_POSTGRES") or os.environ.get("DATABASE_URL")
    if args.database and not url:
        raise RefreshError("NEON_POSTGRES is not set.")

    if args.database and args.skip_if_fresher_than:
        age = hours_since_refresh(url)
        if age is not None and age < args.skip_if_fresher_than:
            print(f"Bars were refreshed {age:.1f} h ago; nothing to do.")
            return

    bars = download()
    print(f"{len(bars)} trading days, {bars.index[0].date()} to {bars.index[-1].date()}")
    print(bars["Close"].tail(3).round(2).to_string())
    report_recent_gaps(bars)

    if args.csv:
        write_csv(bars, args.csv)
    if args.database:
        write_database(bars, url)


if __name__ == "__main__":
    try:
        main()
    except RefreshError as error:
        sys.exit(f"error: {error}")
