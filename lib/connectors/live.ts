import {
  STATISTICS_CONNECTORS,
  validateStatisticRecord,
  type IntegrationState,
  type SourceStatus,
  type StatisticRecord,
  type StatisticsConnector,
} from "./statistics";

export interface LiveConnectorResult {
  id: string;
  integration: IntegrationState;
  status: SourceStatus | null;
  record: StatisticRecord | null;
  latencyMs: number | null;
  endpoint: string | null;
  error: string | null;
}

export interface LiveConnectorsPayload {
  fetchedAt: string;
  summary: {
    total: number;
    live: number;
    snapshot: number;
    unavailable: number;
    notConnected: number;
  };
  connectors: LiveConnectorResult[];
}

type FetchLike = typeof fetch;

interface LiveAdapter {
  id: string;
  endpoint: string;
  fetchRecord: (fetchImpl: FetchLike, retrievedAt: string) => Promise<StatisticRecord>;
}

const REQUEST_TIMEOUT_MS = 4500;
const USER_AGENT = "CivilisationOne-CivScore/1.0 (+https://civilisation.one)";

async function fetchJson<T>(fetchImpl: FetchLike, url: string): Promise<T> {
  const response = await fetchImpl(url, {
    headers: {
      accept: "application/json",
      "user-agent": USER_AGENT,
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return (await response.json()) as T;
}

async function fetchText(fetchImpl: FetchLike, url: string): Promise<string> {
  const response = await fetchImpl(url, {
    headers: {
      accept: "text/csv,text/plain,*/*",
      "user-agent": USER_AGENT,
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return await response.text();
}

function buildWorldBankRecord(
  payload: unknown,
  retrievedAt: string,
): StatisticRecord {
  const rows = Array.isArray(payload) && Array.isArray(payload[1]) ? payload[1] : [];
  const entry = rows.find(
    (item): item is { value: number; date: string; countryiso3code?: string } =>
      Boolean(item) && typeof item === "object" && typeof (item as { value?: unknown }).value === "number",
  );
  if (!entry) {
    throw new Error("No numeric World Bank observation returned");
  }
  return validateStatisticRecord({
    record_id: "C1-STAT-100001",
    source: {
      provider: "World Bank Open Data",
      dataset: "World Development Indicators (SP.POP.TOTL)",
      source_url: "https://api.worldbank.org/v2/country/WLD/indicator/SP.POP.TOTL",
      source_record_id: `SP.POP.TOTL:${entry.countryiso3code ?? "WLD"}:${entry.date}`,
    },
    classification: {
      entity_class: "LIVING",
      measurement_system: "KOWALSKI_M",
      domain: "DEMOGRAPHY",
      parameter_id: "M_POP_001",
    },
    observation: {
      entity: "population:WLD",
      value: entry.value,
      unit: "people",
      period: String(entry.date),
      geography: entry.countryiso3code ?? "WLD",
    },
    quality: {
      status: "LIVE",
      evidence_grade: "E2",
      confidence: null,
      freshness: "CURRENT",
    },
    provenance: {
      retrieved_at: retrievedAt,
      method: "REST API",
      connector_version: "1.0",
      transformation_version: "1.0",
    },
  });
}

function buildUisRecord(
  payload: { records?: Array<{ indicatorId?: string; geoUnit?: string; year?: number; value?: number }> },
  retrievedAt: string,
): StatisticRecord {
  const records = (payload.records ?? []).filter(
    (item) => typeof item.value === "number" && Number.isFinite(item.value) && typeof item.year === "number",
  );
  records.sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
  const latest = records[0];
  if (!latest || typeof latest.value !== "number" || typeof latest.year !== "number") {
    throw new Error("No numeric UNESCO UIS observation returned");
  }
  const geo = latest.geoUnit ?? "USA";
  const indicator = latest.indicatorId ?? "ROFST.1.CP";
  return validateStatisticRecord({
    record_id: "C1-STAT-100002",
    source: {
      provider: "UNESCO Institute for Statistics",
      dataset: `UIS Public API (${indicator})`,
      source_url: "https://api.uis.unesco.org/api/public/data/indicators",
      source_record_id: `${indicator}:${geo}:${latest.year}`,
    },
    classification: {
      entity_class: "LIVING",
      measurement_system: "KOWALSKI_M",
      domain: "EDUCATION",
      parameter_id: "M_EDU_001",
    },
    observation: {
      entity: `population:${geo}`,
      value: latest.value,
      unit: "rate",
      period: String(latest.year),
      geography: geo,
    },
    quality: {
      status: "LIVE",
      evidence_grade: "E2",
      confidence: null,
      freshness: "CURRENT",
    },
    provenance: {
      retrieved_at: retrievedAt,
      method: "REST API",
      connector_version: "1.0",
      transformation_version: "1.0",
    },
  });
}

function buildWhoRecord(
  id: string,
  recordId: string,
  system: "KOWALSKI_M" | "INTERACTION",
  parameterId: string,
  payload: { value?: Array<{ Id?: number; IndicatorCode?: string; SpatialDim?: string; TimeDim?: number; NumericValue?: number }> },
  retrievedAt: string,
): StatisticRecord {
  const row = (payload.value ?? []).find(
    (item) => typeof item.NumericValue === "number" && Number.isFinite(item.NumericValue),
  );
  if (!row || typeof row.NumericValue !== "number") {
    throw new Error(`No numeric WHO GHO observation returned for ${id}`);
  }
  const indicator = row.IndicatorCode ?? "WHOSIS_000001";
  const geo = row.SpatialDim ?? "GLOBAL";
  const period = row.TimeDim ? String(row.TimeDim) : "latest";
  return validateStatisticRecord({
    record_id: recordId,
    source: {
      provider: "WHO Global Health Observatory",
      dataset: `GHO OData (${indicator})`,
      source_url: `https://ghoapi.azureedge.net/api/${indicator}`,
      source_record_id: `${indicator}:${geo}:${period}:${row.Id ?? "0"}`,
    },
    classification: {
      entity_class: "LIVING",
      measurement_system: system,
      domain: "HEALTH",
      parameter_id: parameterId,
    },
    observation: {
      entity: `population:${geo}`,
      value: row.NumericValue,
      unit: "years",
      period,
      geography: geo,
    },
    quality: {
      status: "LIVE",
      evidence_grade: "E2",
      confidence: null,
      freshness: "CURRENT",
    },
    provenance: {
      retrieved_at: retrievedAt,
      method: "OData REST API",
      connector_version: "1.0",
      transformation_version: "1.0",
    },
  });
}

function buildOwidRecord(csvText: string, retrievedAt: string): StatisticRecord {
  const lines = csvText.trim().split(/\r?\n/);
  let latestYear = -1;
  let latestValue: number | null = null;
  let geo = "USA";
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line.includes(",USA,") && !line.includes(",OWID_WRL,")) continue;
    const cols = line.split(",");
    const code = cols[1] === "OWID_WRL" ? "WLD" : cols[1] || "USA";
    const year = Number(cols[2]);
    const val = Number(cols[3]);
    if (Number.isFinite(year) && Number.isFinite(val) && year > latestYear) {
      latestYear = year;
      latestValue = val;
      geo = code;
    }
  }
  if (latestValue === null || latestYear < 0) {
    throw new Error("No OWID observation found in CSV");
  }
  return validateStatisticRecord({
    record_id: "C1-STAT-100004",
    source: {
      provider: "Our World in Data",
      dataset: "Primary Energy Consumption (OWID Grapher)",
      source_url: "https://ourworldindata.org/grapher/primary-energy-cons.csv",
      source_record_id: `${geo}:${latestYear}:primary_energy_consumption`,
    },
    classification: {
      entity_class: "LIVING",
      measurement_system: "KOWALSKI_M",
      domain: "CROSS_DOMAIN",
      parameter_id: "M_DAT_001",
    },
    observation: {
      entity: `energy:${geo}`,
      value: latestValue,
      unit: "TWh/year",
      period: String(latestYear),
      geography: geo,
    },
    quality: {
      status: "LIVE",
      evidence_grade: "E2",
      confidence: null,
      freshness: "CURRENT",
    },
    provenance: {
      retrieved_at: retrievedAt,
      method: "Live CSV endpoint",
      connector_version: "1.0",
      transformation_version: "1.0",
    },
  });
}

function buildOpenAlexRecord(
  payload: { meta?: { count?: number } },
  retrievedAt: string,
): StatisticRecord {
  const count = payload.meta?.count;
  if (typeof count !== "number" || !Number.isFinite(count)) {
    throw new Error("No OpenAlex count returned");
  }
  return validateStatisticRecord({
    record_id: "C1-STAT-100005",
    source: {
      provider: "OpenAlex",
      dataset: "OpenAlex Works Index",
      source_url: "https://api.openalex.org/works",
      source_record_id: `works:total:${retrievedAt.slice(0, 10)}`,
    },
    classification: {
      entity_class: "LIVING",
      measurement_system: "KOWALSKI_M",
      domain: "SCIENCE",
      parameter_id: "M_SCI_001",
    },
    observation: {
      entity: "research:global",
      value: count,
      unit: "works",
      period: retrievedAt.slice(0, 4),
      geography: "WLD",
    },
    quality: {
      status: "LIVE",
      evidence_grade: "E2",
      confidence: null,
      freshness: "CURRENT",
    },
    provenance: {
      retrieved_at: retrievedAt,
      method: "REST API",
      connector_version: "1.0",
      transformation_version: "1.0",
    },
  });
}

function buildEuropePmcRecord(
  payload: { hitCount?: number },
  retrievedAt: string,
): StatisticRecord {
  const count = payload.hitCount;
  if (typeof count !== "number" || !Number.isFinite(count)) {
    throw new Error("No Europe PMC hitCount returned");
  }
  return validateStatisticRecord({
    record_id: "C1-STAT-100006",
    source: {
      provider: "Europe PMC",
      dataset: "Europe PMC Literature Index",
      source_url: "https://www.ebi.ac.uk/europepmc/webservices/rest/search",
      source_record_id: `epmc:science:${retrievedAt.slice(0, 10)}`,
    },
    classification: {
      entity_class: "LIVING",
      measurement_system: "KOWALSKI_M",
      domain: "SCIENCE",
      parameter_id: "M_SCI_002",
    },
    observation: {
      entity: "research:biomedical",
      value: count,
      unit: "publications",
      period: retrievedAt.slice(0, 4),
      geography: "WLD",
    },
    quality: {
      status: "LIVE",
      evidence_grade: "E2",
      confidence: null,
      freshness: "CURRENT",
    },
    provenance: {
      retrieved_at: retrievedAt,
      method: "REST API",
      connector_version: "1.0",
      transformation_version: "1.0",
    },
  });
}

function buildPubMedRecord(
  payload: { esearchresult?: { count?: string } },
  retrievedAt: string,
): StatisticRecord {
  const raw = payload.esearchresult?.count;
  const count = raw ? Number(raw) : NaN;
  if (!Number.isFinite(count)) {
    throw new Error("No PubMed esearch count returned");
  }
  return validateStatisticRecord({
    record_id: "C1-STAT-100007",
    source: {
      provider: "PubMed",
      dataset: "NCBI Entrez E-utilities",
      source_url: "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi",
      source_record_id: `pubmed:science:${retrievedAt.slice(0, 10)}`,
    },
    classification: {
      entity_class: "LIVING",
      measurement_system: "KOWALSKI_M",
      domain: "SCIENCE",
      parameter_id: "M_SCI_003",
    },
    observation: {
      entity: "research:pubmed",
      value: count,
      unit: "publications",
      period: retrievedAt.slice(0, 4),
      geography: "WLD",
    },
    quality: {
      status: "LIVE",
      evidence_grade: "E2",
      confidence: null,
      freshness: "CURRENT",
    },
    provenance: {
      retrieved_at: retrievedAt,
      method: "REST API",
      connector_version: "1.0",
      transformation_version: "1.0",
    },
  });
}

function buildNasaEonetRecord(
  payload: { events?: Array<{ id?: string }> },
  retrievedAt: string,
): StatisticRecord {
  const events = payload.events;
  if (!Array.isArray(events)) {
    throw new Error("No NASA EONET events array returned");
  }
  return validateStatisticRecord({
    record_id: "C1-STAT-100009",
    source: {
      provider: "NASA Earth Science",
      dataset: "EONET v3 Open Natural Events",
      source_url: "https://eonet.gsfc.nasa.gov/api/v3/events",
      source_record_id: `eonet:open:${retrievedAt.slice(0, 10)}`,
    },
    classification: {
      entity_class: "LIVING",
      measurement_system: "INTERACTION",
      domain: "EARTH_SYSTEMS",
      parameter_id: "I_EAR_001",
    },
    observation: {
      entity: "earth:open-events",
      value: events.length,
      unit: "events",
      period: retrievedAt.slice(0, 10),
      geography: "WLD",
    },
    quality: {
      status: "LIVE",
      evidence_grade: "E2",
      confidence: null,
      freshness: "CURRENT",
    },
    provenance: {
      retrieved_at: retrievedAt,
      method: "REST API",
      connector_version: "1.0",
      transformation_version: "1.0",
    },
  });
}

export const LIVE_ADAPTERS: LiveAdapter[] = [
  {
    id: "M-WB",
    endpoint: "https://api.worldbank.org/v2/country/WLD/indicator/SP.POP.TOTL?format=json&per_page=5",
    fetchRecord: async (fetchImpl, retrievedAt) => {
      const data = await fetchJson<unknown>(
        fetchImpl,
        "https://api.worldbank.org/v2/country/WLD/indicator/SP.POP.TOTL?format=json&per_page=5",
      );
      return buildWorldBankRecord(data, retrievedAt);
    },
  },
  {
    id: "M-UIS",
    endpoint: "https://api.uis.unesco.org/api/public/data/indicators?geoUnit=USA&indicator=ROFST.1.CP",
    fetchRecord: async (fetchImpl, retrievedAt) => {
      const data = await fetchJson<{ records?: Array<{ indicatorId?: string; geoUnit?: string; year?: number; value?: number }> }>(
        fetchImpl,
        "https://api.uis.unesco.org/api/public/data/indicators?geoUnit=USA&indicator=ROFST.1.CP",
      );
      return buildUisRecord(data, retrievedAt);
    },
  },
  {
    id: "M-WHO",
    endpoint: "https://ghoapi.azureedge.net/api/WHOSIS_000001?$top=5&$filter=SpatialDim%20eq%20%27GLOBAL%27",
    fetchRecord: async (fetchImpl, retrievedAt) => {
      const data = await fetchJson<{ value?: Array<{ Id?: number; IndicatorCode?: string; SpatialDim?: string; TimeDim?: number; NumericValue?: number }> }>(
        fetchImpl,
        "https://ghoapi.azureedge.net/api/WHOSIS_000001?$top=5&$filter=SpatialDim%20eq%20%27GLOBAL%27",
      );
      return buildWhoRecord("M-WHO", "C1-STAT-100003", "KOWALSKI_M", "M_HLT_001", data, retrievedAt);
    },
  },
  {
    id: "M-OWID",
    endpoint: "https://ourworldindata.org/grapher/primary-energy-cons.csv?v=1&csvType=filtered&useColumnShortNames=true&country=USA",
    fetchRecord: async (fetchImpl, retrievedAt) => {
      const csv = await fetchText(
        fetchImpl,
        "https://ourworldindata.org/grapher/primary-energy-cons.csv?v=1&csvType=filtered&useColumnShortNames=true&country=USA",
      );
      return buildOwidRecord(csv, retrievedAt);
    },
  },
  {
    id: "M-OPENALEX",
    endpoint: "https://api.openalex.org/works?per-page=1&select=id,publication_year",
    fetchRecord: async (fetchImpl, retrievedAt) => {
      const data = await fetchJson<{ meta?: { count?: number } }>(
        fetchImpl,
        "https://api.openalex.org/works?per-page=1&select=id,publication_year",
      );
      return buildOpenAlexRecord(data, retrievedAt);
    },
  },
  {
    id: "M-EPMC",
    endpoint: "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=science&format=json&pageSize=1",
    fetchRecord: async (fetchImpl, retrievedAt) => {
      const data = await fetchJson<{ hitCount?: number }>(
        fetchImpl,
        "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=science&format=json&pageSize=1",
      );
      return buildEuropePmcRecord(data, retrievedAt);
    },
  },
  {
    id: "M-PUBMED",
    endpoint: "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term=science&retmode=json&retmax=1",
    fetchRecord: async (fetchImpl, retrievedAt) => {
      const data = await fetchJson<{ esearchresult?: { count?: string } }>(
        fetchImpl,
        "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term=science&retmode=json&retmax=1",
      );
      return buildPubMedRecord(data, retrievedAt);
    },
  },
  {
    id: "I-WHO",
    endpoint: "https://ghoapi.azureedge.net/api/WHOSIS_000001?$top=1",
    fetchRecord: async (fetchImpl, retrievedAt) => {
      const data = await fetchJson<{ value?: Array<{ Id?: number; IndicatorCode?: string; SpatialDim?: string; TimeDim?: number; NumericValue?: number }> }>(
        fetchImpl,
        "https://ghoapi.azureedge.net/api/WHOSIS_000001?$top=1",
      );
      return buildWhoRecord("I-WHO", "C1-STAT-100008", "INTERACTION", "I_HLT_001", data, retrievedAt);
    },
  },
  {
    id: "I-NASAEARTH",
    endpoint: "https://eonet.gsfc.nasa.gov/api/v3/events?limit=20&status=open",
    fetchRecord: async (fetchImpl, retrievedAt) => {
      const data = await fetchJson<{ events?: Array<{ id?: string }> }>(
        fetchImpl,
        "https://eonet.gsfc.nasa.gov/api/v3/events?limit=20&status=open",
      );
      return buildNasaEonetRecord(data, retrievedAt);
    },
  },
];

const ADAPTER_BY_ID = new Map(LIVE_ADAPTERS.map((adapter) => [adapter.id, adapter]));

async function probeConnector(
  connector: StatisticsConnector,
  fetchImpl: FetchLike,
  retrievedAt: string,
): Promise<LiveConnectorResult> {
  const adapter = ADAPTER_BY_ID.get(connector.id);
  if (!adapter) {
    return {
      id: connector.id,
      integration: connector.integration,
      status: connector.status,
      record: null,
      latencyMs: null,
      endpoint: null,
      error: null,
    };
  }

  const startedAt = Date.now();
  try {
    const record = await adapter.fetchRecord(fetchImpl, retrievedAt);
    return {
      id: connector.id,
      integration: "LIVE_API",
      status: "LIVE",
      record,
      latencyMs: Date.now() - startedAt,
      endpoint: adapter.endpoint,
      error: null,
    };
  } catch (error) {
    return {
      id: connector.id,
      integration: "LIVE_API",
      status: "UNAVAILABLE",
      record: null,
      latencyMs: Date.now() - startedAt,
      endpoint: adapter.endpoint,
      error: error instanceof Error ? error.message : "Request failed",
    };
  }
}

export async function fetchLiveConnectors(
  fetchImpl: FetchLike = fetch,
): Promise<LiveConnectorsPayload> {
  const fetchedAt = new Date().toISOString();
  const connectors = await Promise.all(
    STATISTICS_CONNECTORS.map((connector) => probeConnector(connector, fetchImpl, fetchedAt)),
  );

  return {
    fetchedAt,
    summary: {
      total: connectors.length,
      live: connectors.filter((item) => item.status === "LIVE").length,
      snapshot: connectors.filter((item) => item.integration === "SNAPSHOT").length,
      unavailable: connectors.filter((item) => item.status === "UNAVAILABLE").length,
      notConnected: connectors.filter((item) => item.integration === "NOT_CONNECTED").length,
    },
    connectors,
  };
}
