"use client";

/**
 * Optional React adapter for the existing dashboard display.
 * Import from "@/lib/gtims/react" in client components.
 */
import { useEffect, useMemo, useState } from "react";
import { buildDashboard, type DashboardModel } from "./index";
import type { Horizon, ThreatRecord } from "./types";
import type { ThresholdSet } from "./levels";

export interface ObservatoryFeed { records: ThreatRecord[]; thresholds: ThresholdSet[] }

/**
 * Loads a GTIMS feed (JSON: { records, thresholds }) and returns the dashboard model.
 * Refreshes every `refreshMs` (default 5 min). Pass the result straight into your display.
 */
export function useThreatObservatory(feedUrl: string, horizon: Horizon = "1y", refreshMs = 300_000) {
  const [feed, setFeed] = useState<ObservatoryFeed | null>(null);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let alive = true;
    const ctrl = new AbortController();
    const load = async () => {
      try {
        const res = await fetch(feedUrl, { signal: ctrl.signal, headers: { accept: "application/json" } });
        if (!res.ok) throw new Error(`feed ${res.status}`);
        const json = (await res.json()) as ObservatoryFeed;
        if (alive) { setFeed(json); setError(null); }
      } catch (e) {
        if (alive && (e as Error).name !== "AbortError") setError(e as Error);
      }
    };
    load();
    const t = setInterval(load, refreshMs);
    return () => { alive = false; ctrl.abort(); clearInterval(t); };
  }, [feedUrl, refreshMs]);

  const model: DashboardModel | null = useMemo(
    () => (feed ? buildDashboard(feed.records, feed.thresholds, horizon) : null),
    [feed, horizon],
  );
  return { model, error, loading: !feed && !error };
}
