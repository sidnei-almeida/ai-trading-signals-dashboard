"use client";

import { AgentModePersona } from "@/components/dashboard/agent-mode-persona";
import { Panel } from "@/components/dashboard/panel";
import { SpecLine } from "@/components/settings/settings-form";
import {
  getOperatingModeConfig,
  STRATEGY_MODE_ORDER,
} from "@/lib/operating-modes";
import { useDashboardStore } from "@/store/dashboard-store";
import type { StrategyMode } from "@/types/rl-trading";
import { cn } from "@/lib/utils";

function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

export function SettingsOperatingModeCard({
  onModeChange,
}: {
  onModeChange: (mode: StrategyMode) => void;
}) {
  const strategyMode = useDashboardStore((s) => s.strategyMode);

  return (
    <Panel
      title="Operating Mode"
      subtitle="Risk profile · mode-adjusted PPO targets"
      className="h-full"
      bodyClassName="flex h-full min-h-0 flex-col gap-3 p-3"
    >
      <AgentModePersona mode={strategyMode} className="shrink-0" />
      <div className="grid grid-cols-1 grow gap-1.5 sm:grid-cols-3 sm:grid-rows-[auto_auto_1fr]">
        {STRATEGY_MODE_ORDER.map((mode) => {
          const cfg = getOperatingModeConfig(mode);
          const selected = strategyMode === mode;
          return (
            <button
              key={mode}
              type="button"
              onClick={() => onModeChange(mode)}
              className={cn(
                "row-span-3 grid grid-rows-subgrid gap-y-0 rounded-md border px-2.5 py-2 text-left transition-colors",
                selected
                  ? "border-amber-500/40 bg-amber-950/25"
                  : "border-zinc-800/80 bg-zinc-950/40 hover:border-zinc-700",
              )}
            >
              <p className="text-[11px] font-medium text-zinc-200">{cfg.label}</p>
              <p className="mt-0.5 text-[10px] leading-snug text-zinc-500">
                {cfg.description}
              </p>
              <span className="mt-2 flex flex-col justify-evenly gap-1 border-t border-zinc-800/70 pt-2">
                <SpecLine label="Intensity" value={percent(cfg.rebalanceIntensity)} />
                <SpecLine label="Max asset" value={percent(cfg.maxSingleAssetAllocation)} />
                <SpecLine label="Max step" value={percent(cfg.maxRebalanceStep)} />
                <SpecLine label="Cash" value={percent(cfg.cashReservePct)} />
                <SpecLine label="Risk" value={`${cfg.riskMultiplier}×`} />
              </span>
            </button>
          );
        })}
      </div>
    </Panel>
  );
}
