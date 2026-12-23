import { RL_TICKERS } from "@/lib/constants";
import { formatAllocation } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AllocationWeights, Ticker } from "@/types/rl-trading";

const BAR_COLORS: Record<Ticker, string> = {
  AAPL: "#34d399",
  MSFT: "#60a5fa",
  GOOGL: "#fbbf24",
  AMZN: "#f87171",
  NVDA: "#a78bfa",
};

/** One bar per stock, spread over whatever height the card has left. */
export function WeightBars({
  weights,
  className,
}: {
  weights: AllocationWeights;
  className?: string;
}) {
  return (
    <div className={cn("flex w-full grow flex-col justify-evenly gap-1.5", className)}>
      {RL_TICKERS.map((ticker) => {
        const weight = weights[ticker] ?? 0;
        const widthPct = Math.min(100, Math.max(0, weight * 100));

        return (
          <div
            key={ticker}
            className="grid w-full grid-cols-[48px_minmax(0,1fr)_58px] items-center gap-2"
          >
            <span className="font-mono text-[11px] font-medium leading-none text-zinc-300">
              {ticker}
            </span>
            <div className="h-4 w-full overflow-hidden rounded-sm bg-zinc-800/70">
              <div
                className="h-full rounded-sm transition-[width] duration-300 ease-out"
                style={{
                  width: `${widthPct}%`,
                  backgroundColor: BAR_COLORS[ticker],
                }}
              />
            </div>
            <span className="text-right font-mono text-xs font-medium tabular-nums text-zinc-200">
              {formatAllocation(weight)}
            </span>
          </div>
        );
      })}
    </div>
  );
}
