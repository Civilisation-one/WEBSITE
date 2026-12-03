/**
 * C1-DFC-003 — bounded operational statistics connectors.
 * Retrieval only: no source truth validation and no CivScore output writes.
 */
export type OperationalConnectorId = "M-WB" | "M-UIS" | "M-WHO" | "M-UNDP" | "M-OPENALEX";
export type RetrievalStatus = "LIVE" | "UNAVAILABLE" | "UNVERIFIED" | "NOT_CONFIGURED";

export interface ConnectorObservation {
  connectorId: OperationalConnectorId;
  provider: string;
  dataset: string;
  sourceUrl: string;
  sourceRecordId: string;
  geography: string | null;
  period: string;
  indicator: string;
  value: number;
  unit: string;
  retrievedAt: string;
  status: "UNVERIFIED";
  evidenceGrade: "E2";
  method: "REST_API" | "ODATA_API";
}

export interface ConnectorDescriptor {
  id: OperationalConnectorId;
  provider: string;
  integration: "LIVE_API" | "NOT_CONNECTED";
  retrievalStatus: RetrievalStatus;
  capability: string;
  limitation: string;
}

export const OPERATIONAL_CONNECTORS: ConnectorDescriptor[] = [
  { id: "M-WB", provider: "World Bank Open Data", integration: "LIVE_API", retrievalStatus: "UNVERIFIED", capability: "Population total (SP.POP.TOTL)", limitation: "A retrieved API value remains unverified evidence." },
  { id: "M-UIS", provider: "UNESCO Institute for Statistics", integration: "NOT_CONNECTED", retrievalStatus: "NOT_CONFIGURED", capability: "Education, science and culture statistics", limitation: "The current UIS Data API endpoint and response contract must be pinned before enabling ingestion." },
  { id: "M-WHO", provider: "WHO Global Health Observatory", integration: "LIVE_API", retrievalStatus: "UNVERIFIED", capability: "Life expectancy at birth (WHOSIS_000001)", limitation: "The adapter selects a country/year match and does not aggregate subgroups." },
  { id: "M-UNDP", provider: "UNDP Human Development Data", integration: "NOT_CONNECTED", retrievalStatus: "NOT_CONFIGURED", capability: "Human development indicators", limitation: "A stable public API contract and dataset identifier must be confirmed before enabling ingestion." },
  { id: "M-OPENALEX", provider: "OpenAlex", integration: "LIVE_API", retrievalStatus: "UNVERIFIED", capability: "Works/publication activity count by publication year", limitation: "Publication volume measures research activity, not scientific quality or truth." },
];

export class ConnectorNotConfiguredError extends Error {
  constructor(readonly connectorId: OperationalConnectorId) {
    super("Connector " + connectorId + " is not configured for live retrieval.");
    this.name = "ConnectorNotConfiguredError";
  }
}
export class ConnectorDataError extends Error {
  constructor(message: string) { super(message); this.name = "ConnectorDataError"; }
}
type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

async function readJson<T>(fetchImpl: FetchLike, url: string): Promise<T> {
  const response = await fetchImpl(url, {
    headers: { Accept: "application/json", "User-Agent": "Civilisation.One-CivScore/DFC-003" },
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new ConnectorDataError("Upstream returned HTTP " + response.status);
  return response.json() as Promise<T>;
}
function numericValue(value: unknown, label: string): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) throw new ConnectorDataError("Upstream response has no finite " + label + ".");
  return parsed;
}

export async function retrieveConnectorObservation(
  connectorId: OperationalConnectorId,
  country: string,
  year: number,
  fetchImpl: FetchLike = fetch,
): Promise<ConnectorObservation> {
  const iso2 = country.toUpperCase();
  if (!/^[A-Z]{2}$/.test(iso2)) throw new ConnectorDataError("country must be a two-letter ISO 3166-1 alpha-2 code.");
  if (!Number.isInteger(year) || year < 1960 || year > new Date().getUTCFullYear()) {
    throw new ConnectorDataError("year is outside the supported range.");
  }
  const iso3ByIso2: Record<string, string> = { GB: "GBR", US: "USA", PL: "POL", DE: "DEU", FR: "FRA", IN: "IND", JP: "JPN", BR: "BRA", CA: "CAN", AU: "AUS" };
  const iso3 = iso3ByIso2[iso2];
  if (!iso3 && connectorId === "M-WHO") throw new ConnectorDataError("WHO adapter currently requires an ISO3 mapping for this country.");
  const retrievedAt = new Date().toISOString();

  if (connectorId === "M-WB") {
    const url = "https://api.worldbank.org/v2/country/" + encodeURIComponent(iso2.toLowerCase()) +
      "/indicator/SP.POP.TOTL?format=json&date=" + year + "&per_page=5";
    const payload = await readJson<unknown[]>(fetchImpl, url);
    const rows = Array.isArray(payload) && Array.isArray(payload[1]) ? payload[1] as Array<Record<string, unknown>> : [];
    const row = rows.find((item) => item.value !== null && item.value !== undefined);
    if (!row) throw new ConnectorDataError("World Bank returned no observation for the requested country/year.");
    return {
      connectorId, provider: "World Bank Open Data", dataset: "World Development Indicators",
      sourceUrl: url, sourceRecordId: "SP.POP.TOTL:" + iso2 + ":" + year,
      geography: iso2, period: String(year), indicator: "SP.POP.TOTL",
      value: numericValue(row.value, "population"), unit: "persons",
      retrievedAt, status: "UNVERIFIED", evidenceGrade: "E2", method: "REST_API",
    };
  }
  if (connectorId === "M-WHO") {
    const url = "https://ghoapi.azureedge.net/api/WHOSIS_000001?$filter=SpatialDim%20eq%20%27" +
      iso3 + "%27%20and%20TimeDim%20eq%20" + year;
    const payload = await readJson<{ value?: Array<Record<string, unknown>> }>(fetchImpl, url);
    const rows = Array.isArray(payload.value) ? payload.value : [];
    if (rows.length !== 1) {
      throw new ConnectorDataError("WHO response is missing or ambiguous for the requested country/year; disaggregation must be resolved explicitly.");
    }
    const row = rows[0];
    if (row.NumericValue === null || row.NumericValue === undefined) {
      throw new ConnectorDataError("WHO returned no numeric observation for the requested country/year.");
    }
    return {
      connectorId, provider: "WHO Global Health Observatory", dataset: "Global Health Observatory",
      sourceUrl: url, sourceRecordId: "WHOSIS_000001:" + iso3 + ":" + year,
      geography: iso2, period: String(year), indicator: "WHOSIS_000001",
      value: numericValue(row.NumericValue, "life expectancy"), unit: "years",
      retrievedAt, status: "UNVERIFIED", evidenceGrade: "E2", method: "ODATA_API",
    };
  }
  if (connectorId === "M-OPENALEX") {
    const from = year + "-01-01";
    const to = year + "-12-31";
    const url = "https://api.openalex.org/works?filter=from_publication_date:" + from +
      ",to_publication_date:" + to + "&per-page=1";
    const payload = await readJson<{ meta?: { count?: unknown } }>(fetchImpl, url);
    return {
      connectorId, provider: "OpenAlex", dataset: "OpenAlex Works",
      sourceUrl: url, sourceRecordId: "works:publication-date:" + year,
      geography: null, period: String(year), indicator: "works_count",
      value: numericValue(payload.meta?.count, "works count"), unit: "works",
      retrievedAt, status: "UNVERIFIED", evidenceGrade: "E2", method: "REST_API",
    };
  }
  throw new ConnectorNotConfiguredError(connectorId);
}
