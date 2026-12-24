"use client";

import { MetricTile } from "@/components/dashboard/metric-tile";
import { Panel } from "@/components/dashboard/panel";
import {
  INFERENCE_ENDPOINT,
  INFERENCE_RUNTIME_LABEL,
  POLICY_MODEL_INFO,
  RL_TICKERS,
} from "@/lib/constants";
import { useDashboardStore } from "@/store/dashboard-store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function PolicyModelInfoCard({ onRunInference }: { onRunInference: () => void }) {
  const lastPrediction = useDashboardStore((s) => s.lastPrediction);
  const universe = RL_TICKERS.join(" · ");

  return (
    <Panel
      title="Model Info"
      subtitle="PPO policy · research demo"
      className="h-full"
      bodyClassName="flex h-full min-h-0 flex-col justify-between p-3"
    >
      <div className="grid grow grid-cols-2 md:auto-rows-fr gap-2">
        <MetricTile label="Algorithm" value={POLICY_MODEL_INFO.algorithm} />
        <MetricTile label="Runtime" value={POLICY_MODEL_INFO.runtime} />
        <MetricTile label="Observation dim" value={POLICY_MODEL_INFO.observationDim} />
        <MetricTile label="Action dim" value={POLICY_MODEL_INFO.actionDim} />
        <MetricTile className="max-md:col-span-2" label="Universe" value={universe} />
        <MetricTile
          className="max-md:col-span-2"
          label="Endpoint"
          value={`POST ${INFERENCE_ENDPOINT} · ${INFERENCE_RUNTIME_LABEL}`}
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-zinc-800/70 pt-3">
        <Badge
          variant="outline"
          className={
            lastPrediction?.isLive
              ? "border-emerald-500/40 text-[10px] text-emerald-400"
              : "border-amber-500/40 text-[10px] text-amber-400"
          }
        >
          {lastPrediction?.isLive ? "Live PPO" : "Demo fallback"}
        </Badge>
        <Button size="sm" className="h-7 text-xs" onClick={onRunInference}>
          Run policy inference
        </Button>
        <span className="text-[10px] text-zinc-600">
          {lastPrediction?.fetchedAt
            ? `Last run ${new Date(lastPrediction.fetchedAt).toLocaleTimeString()}`
            : "No inference this session"}
        </span>
      </div>
    </Panel>
  );
}
