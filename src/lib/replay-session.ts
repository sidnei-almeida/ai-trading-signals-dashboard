import type { ReplayEngine } from "@/lib/replay-engine";

/** Shared replay engine — must be singleton across hooks/components. */
let sharedEngine: ReplayEngine | null = null;

export function getSharedReplayEngine(): ReplayEngine | null {
  return sharedEngine;
}

export function setSharedReplayEngine(engine: ReplayEngine | null): void {
  sharedEngine = engine;
}

export function clearSharedReplayEngine(): void {
  sharedEngine = null;
}
