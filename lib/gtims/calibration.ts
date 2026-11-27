import type { Horizon } from "./types";

/**
 * Forecast ledger: every published probability becomes a scorable forecast.
 * When the horizon closes it is resolved against what happened.
 */
export interface Forecast {
  id: string;
  threatId: string;
  question: string;          // resolvable yes/no question
  horizon: Horizon;
  probability: number;       // central estimate at issue time
  issuedAt: string;
  resolvesAt: string;
  forecaster: string;        // method or analyst id
  outcome?: 0 | 1;
  resolvedAt?: string;
  resolutionSourceId?: string;
}

const HORIZON_MS: Record<Horizon, number> = {
  "24h": 864e5,
  "1y": 365.25 * 864e5,
  "5y": 5 * 365.25 * 864e5,
  "10y": 10 * 365.25 * 864e5,
  "30y": 30 * 365.25 * 864e5,
};

export function resolvesAt(issuedAt: string, h: Horizon): string {
  return new Date(Date.parse(issuedAt) + HORIZON_MS[h]).toISOString();
}

export function resolve(f: Forecast, outcome: 0 | 1, sourceId: string, at = new Date().toISOString()): Forecast {
  if (f.outcome !== undefined) throw new Error(`forecast ${f.id} already resolved`);
  return { ...f, outcome, resolvedAt: at, resolutionSourceId: sourceId };
}

export interface CalibrationReport {
  forecaster: string;
  n: number;
  brier: number | null;      // 0 = perfect, 0.25 = always saying 50%
  logScore: number | null;   // mean natural-log score (higher is better, 0 = perfect)
  bins: { range: [number, number]; n: number; meanForecast: number; observedRate: number }[];
}

export function calibration(forecasts: Forecast[], forecaster: string, binCount = 10): CalibrationReport {
  const done = forecasts.filter((f) => f.forecaster === forecaster && f.outcome !== undefined);
  const n = done.length;
  if (n === 0) return { forecaster, n, brier: null, logScore: null, bins: [] };
  const eps = 1e-6;
  let b = 0, l = 0;
  for (const f of done) {
    const o = f.outcome!;
    b += (f.probability - o) ** 2;
    const p = Math.min(1 - eps, Math.max(eps, f.probability));
    l += o ? Math.log(p) : Math.log(1 - p);
  }
  const bins = Array.from({ length: binCount }, (_, i) => {
    const lo = i / binCount, hi = (i + 1) / binCount;
    const inBin = done.filter((f) => f.probability >= lo && (i === binCount - 1 ? f.probability <= hi : f.probability < hi));
    return {
      range: [lo, hi] as [number, number],
      n: inBin.length,
      meanForecast: inBin.length ? inBin.reduce((s, f) => s + f.probability, 0) / inBin.length : 0,
      observedRate: inBin.length ? inBin.reduce((s, f) => s + f.outcome!, 0) / inBin.length : 0,
    };
  }).filter((x) => x.n > 0);
  return { forecaster, n, brier: b / n, logScore: l / n, bins };
}
