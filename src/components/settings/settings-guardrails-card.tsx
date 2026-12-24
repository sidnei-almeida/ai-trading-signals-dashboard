"use client";

import { Panel } from "@/components/dashboard/panel";
import { MetricTile } from "@/components/dashboard/metric-tile";
import { SettingRow } from "@/components/settings/settings-form";
import { useDashboardStore } from "@/store/dashboard-store";
import { NumberField } from "@/components/ui/number-field";
import { Slider } from "@/components/ui/slider";

export function SettingsGuardrailsCard() {
  const { guardrails, setGuardrails } = useDashboardStore();

  const maxAsset = `${Math.round(guardrails.maxSingleAssetAllocation * 100)}%`;
  const maxStep = `${Math.round(guardrails.maxRebalanceSize * 100)}%`;
  const cash = `${Math.round(guardrails.cashReservePct * 100)}%`;
  const concentration = `${Math.round(guardrails.concentrationLimit * 100)}%`;

  return (
    <Panel
      title="Risk & Guardrail Configuration"
      subtitle="Editable limits · Risk Controls monitors"
      className="h-full"
      bodyClassName="flex h-full min-h-0 flex-col gap-3 p-3"
    >
      <p className="text-[10px] leading-snug text-zinc-600">
        Mode presets apply on switch. Overrides persist until mode changes. These limits
        constrain simulated rebalancing and risk exposure.
      </p>

      <div className="grid grid-cols-1 grow content-evenly gap-3 sm:grid-cols-2">
        <SettingRow label="Max single-asset allocation" value={maxAsset}>
          <Slider
            min={10}
            max={55}
            step={1}
            value={[guardrails.maxSingleAssetAllocation * 100]}
            onValueChange={([v]) =>
              setGuardrails({ maxSingleAssetAllocation: v / 100 })
            }
          />
        </SettingRow>
        <SettingRow label="Max rebalance step" value={maxStep}>
          <Slider
            min={5}
            max={30}
            step={1}
            value={[guardrails.maxRebalanceSize * 100]}
            onValueChange={([v]) => setGuardrails({ maxRebalanceSize: v / 100 })}
          />
        </SettingRow>
        <SettingRow label="Cash reserve %" value={cash}>
          <NumberField
            aria-label="Cash reserve"
            min={0}
            max={100}
            value={Math.round(guardrails.cashReservePct * 100)}
            onValueChange={(v) => setGuardrails({ cashReservePct: v / 100 })}
          />
        </SettingRow>
        <SettingRow label="Concentration limit %" value={concentration}>
          <NumberField
            aria-label="Concentration limit"
            min={1}
            max={100}
            value={Math.round(guardrails.concentrationLimit * 100)}
            onValueChange={(v) => setGuardrails({ concentrationLimit: v / 100 })}
          />
        </SettingRow>
      </div>

      <div className="flex grow flex-col border-t border-zinc-800/70 pt-3">
        <p className="mb-2 text-[10px] font-medium uppercase tracking-wide text-zinc-500">
          Active limits
        </p>
        <div className="grid grow auto-rows-fr grid-cols-2 gap-2">
          <MetricTile label="Max single asset" value={maxAsset} />
          <MetricTile label="Max rebalance step" value={maxStep} />
          <MetricTile label="Cash reserve" value={cash} />
          <MetricTile label="Concentration limit" value={concentration} />
        </div>
      </div>
    </Panel>
  );
}
