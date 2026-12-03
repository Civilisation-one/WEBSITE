import {
  calculateCountryEnergyK,
  getCountryEnergyRecord,
} from "../civscore/energy";
import { annualEnergyToWatts, calculateKardashev } from "../kkf";

export interface CountryHumanIndicator {
  connectorId: string;
  provider: string;
  label: string;
  value: number;
  unit: string;
  period: string;
  status: "LIVE";
}

export interface CountryLiveCivScorePayload {
  iso2: string;
  iso3: string | null;
  retrievedAt: string;
  infrastructure: {
    source: "LIVE_API" | "SNAPSHOT" | "UNAVAILABLE";
    energyTWh: number | null;
    year: number | null;
    energyIndex: number | null;
    controlledPowerWatts: number | null;
    provider: string;
  };
  humanIndicators: CountryHumanIndicator[];
}

type FetchLike = typeof fetch;

const TIMEOUT_MS = 4500;
const USER_AGENT = "CivilisationOne-CivScore/1.0 (+https://civilisation.one)";

async function fetchJson<T>(fetchImpl: FetchLike, url: string): Promise<T> {
  const res = await fetchImpl(url, {
    headers: { accept: "application/json", "user-agent": USER_AGENT },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

async function fetchText(fetchImpl: FetchLike, url: string): Promise<string> {
  const res = await fetchImpl(url, {
    headers: { accept: "text/csv,text/plain,*/*", "user-agent": USER_AGENT },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return await res.text();
}

async function fetchLiveOwidEnergy(
  iso2: string,
  iso3: string,
  retrievedAt: string,
  fetchImpl: FetchLike,
) {
  const url = `https://ourworldindata.org/grapher/primary-energy-cons.csv?v=1&csvType=filtered&useColumnShortNames=true&country=${encodeURIComponent(iso3)}`;
  const csv = await fetchText(fetchImpl, url);
  const lines = csv.trim().split(/\r?\n/);
  let latestYear = -1;
  let latestTWh: number | null = null;
  const marker = `,${iso3},`;
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line.includes(marker)) continue;
    const cols = line.split(",");
    const year = Number(cols[2]);
    const val = Number(cols[3]);
    if (Number.isFinite(year) && Number.isFinite(val) && year > latestYear) {
      latestYear = year;
      latestTWh = val;
    }
  }
  if (latestTWh === null || latestYear < 0) {
    throw new Error("No live OWID energy row found");
  }
  const kardashev = calculateKardashev({
    assessmentId: `owid-live:${iso2}:${latestYear}`,
    entityId: `energy-system:${iso2}`,
    entityClass: "NON_LIVING_INFRASTRUCTURE",
    assessedAt: retrievedAt,
    periodStart: `${latestYear}-01-01T00:00:00Z`,
    periodEnd: `${latestYear}-12-31T23:59:59Z`,
    controlledPowerWatts: annualEnergyToWatts(latestTWh),
    capabilities: [],
    assessorId: "owid-energy-data-live",
    independent: true,
  });
  return {
    source: "LIVE_API" as const,
    energyTWh: latestTWh,
    year: latestYear,
    energyIndex: kardashev.energyIndex,
    controlledPowerWatts: kardashev.controlledPowerWatts,
    provider: "Our World in Data (live)",
  };
}

async function fetchWorldBankIndicator(
  iso2: string,
  indicator: string,
  connectorId: string,
  label: string,
  unit: string,
  fetchImpl: FetchLike,
): Promise<CountryHumanIndicator | null> {
  const url = `https://api.worldbank.org/v2/country/${encodeURIComponent(iso2.toLowerCase())}/indicator/${encodeURIComponent(indicator)}?format=json&per_page=10`;
  const payload = await fetchJson<unknown>(fetchImpl, url);
  const rows = Array.isArray(payload) && Array.isArray(payload[1]) ? payload[1] : [];
  const entry = rows.find(
    (item): item is { value: number; date: string } =>
      Boolean(item) &&
      typeof item === "object" &&
      typeof (item as { value?: unknown }).value === "number" &&
      Number.isFinite((item as { value: number }).value),
  );
  if (!entry) return null;
  return {
    connectorId,
    provider: "World Bank Open Data",
    label,
    value: entry.value,
    unit,
    period: String(entry.date),
    status: "LIVE",
  };
}

async function fetchWhoLifeExpectancy(
  iso3: string,
  fetchImpl: FetchLike,
): Promise<CountryHumanIndicator | null> {
  const url = `https://ghoapi.azureedge.net/api/WHOSIS_000001?$top=5&$filter=SpatialDim%20eq%20%27${encodeURIComponent(iso3)}%27&$orderby=TimeDim%20desc`;
  const payload = await fetchJson<{ value?: Array<{ TimeDim?: number; NumericValue?: number }> }>(fetchImpl, url);
  const row = (payload.value ?? []).find(
    (item) => typeof item.NumericValue === "number" && Number.isFinite(item.NumericValue),
  );
  if (!row || typeof row.NumericValue !== "number") return null;
  return {
    connectorId: "M-WHO",
    provider: "WHO Global Health Observatory",
    label: "Life expectancy at birth",
    value: row.NumericValue,
    unit: "years",
    period: row.TimeDim ? String(row.TimeDim) : "latest",
    status: "LIVE",
  };
}

async function fetchUisCompletionRate(
  iso3: string,
  fetchImpl: FetchLike,
): Promise<CountryHumanIndicator | null> {
  const url = `https://api.uis.unesco.org/api/public/data/indicators?geoUnit=${encodeURIComponent(iso3)}&indicator=ROFST.1.CP`;
  const payload = await fetchJson<{ records?: Array<{ year?: number; value?: number }> }>(fetchImpl, url);
  const rows = (payload.records ?? []).filter(
    (item) => typeof item.value === "number" && Number.isFinite(item.value) && typeof item.year === "number",
  );
  rows.sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
  const latest = rows[0];
  if (!latest || typeof latest.value !== "number" || typeof latest.year !== "number") return null;
  return {
    connectorId: "M-UIS",
    provider: "UNESCO Institute for Statistics",
    label: "Out-of-school / education rate",
    value: latest.value,
    unit: "rate",
    period: String(latest.year),
    status: "LIVE",
  };
}

export async function fetchCountryLiveCivScore(
  countryCode: string,
  fetchImpl: FetchLike = fetch,
): Promise<CountryLiveCivScorePayload> {
  const iso2 = countryCode.trim().toUpperCase();
  const snapshotRecord = getCountryEnergyRecord(iso2);
  const iso3 = snapshotRecord?.iso3 ?? null;
  const retrievedAt = new Date().toISOString();

  const infraPromise = iso3
    ? fetchLiveOwidEnergy(iso2, iso3, retrievedAt, fetchImpl).catch(() => null)
    : Promise.resolve(null);

  const humanPromises: Array<Promise<CountryHumanIndicator | null>> = [
    fetchWorldBankIndicator(iso2, "SP.POP.TOTL", "M-WB", "Population", "people", fetchImpl).catch(() => null),
    fetchWorldBankIndicator(iso2, "SP.DYN.LE00.IN", "M-WB", "Life expectancy (World Bank)", "years", fetchImpl).catch(() => null),
  ];
  if (iso3) {
    humanPromises.push(fetchWhoLifeExpectancy(iso3, fetchImpl).catch(() => null));
    humanPromises.push(fetchUisCompletionRate(iso3, fetchImpl).catch(() => null));
  }

  const [liveInfra, ...humanResults] = await Promise.all([infraPromise, ...humanPromises]);

  let infrastructure: CountryLiveCivScorePayload["infrastructure"];
  if (liveInfra) {
    infrastructure = liveInfra;
  } else if (snapshotRecord) {
    const snapshotK = calculateCountryEnergyK(iso2);
    infrastructure = {
      source: "SNAPSHOT",
      energyTWh: snapshotRecord.primaryEnergyTWh,
      year: snapshotRecord.year,
      energyIndex: snapshotK.energyIndex,
      controlledPowerWatts: snapshotK.controlledPowerWatts,
      provider: "Our World in Data (snapshot)",
    };
  } else {
    infrastructure = {
      source: "UNAVAILABLE",
      energyTWh: null,
      year: null,
      energyIndex: null,
      controlledPowerWatts: null,
      provider: "Unavailable",
    };
  }

  return {
    iso2,
    iso3,
    retrievedAt,
    infrastructure,
    humanIndicators: humanResults.filter((item): item is CountryHumanIndicator => item !== null),
  };
}
