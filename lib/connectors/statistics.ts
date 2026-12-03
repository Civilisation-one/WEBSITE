/**
 * C1-DFC-002: statistics connector registry.
 * Catalogue entries are integration candidates, not verified integrations.
 * Connectors collect observations; only the measurement engine may turn
 * evidence into K, M or asymmetry outputs.
 */
export const CATALOGUE_ID = "C1-DFC-002";
export const CATALOGUE_VERSION = "1.0";

export type MeasurementSystem = "KOWALSKI_M" | "KARDASHEV_K" | "INTERACTION";

/** Quality labels for retrieved statistics. A successful API response is not VERIFIED. */
export const SOURCE_STATUSES = {
  LIVE: "Successfully retrieved and within freshness policy",
  STALE: "Previously retrieved but outside freshness policy",
  UNAVAILABLE: "Source cannot currently be accessed",
  SIMULATED: "Artificial test data",
  UNVERIFIED: "Retrieved but not sufficiently checked",
  VERIFIED: "Passed the defined validation process",
  DISPUTED: "Conflicting evidence requires investigation",
} as const;
export type SourceStatus = keyof typeof SOURCE_STATUSES;

export type IntegrationState = "NOT_CONNECTED" | "SNAPSHOT" | "LIVE_API";

export interface StatisticsConnector {
  id: string;
  provider: string;
  url: string;
  system: MeasurementSystem;
  coverage: string;
  parameters: string;
  /** First integration wave priority (1–12); null when outside the first wave. */
  wavePriority: number | null;
  integrationMethod: string | null;
  integration: IntegrationState;
  /** Null until CivScore has retrieved data from the source. */
  status: SourceStatus | null;
  accessNote: string | null;
}

const SURVEY_ACCESS =
  "Survey access, licensing and geographical comparability differ by programme and wave.";

const connector = (
  id: string,
  provider: string,
  url: string,
  system: MeasurementSystem,
  coverage: string,
  parameters: string,
  extra: Partial<Pick<StatisticsConnector, "wavePriority" | "integrationMethod" | "integration" | "status" | "accessNote">> = {},
): StatisticsConnector => ({
  id,
  provider,
  url,
  system,
  coverage,
  parameters,
  wavePriority: null,
  integrationMethod: null,
  integration: "NOT_CONNECTED",
  status: null,
  accessNote: null,
  ...extra,
});

export const STATISTICS_CONNECTORS: StatisticsConnector[] = [
  // Kowalski M — living and human systems. Indicators are evidence, not direct measures of wisdom.
  connector("M-WB", "World Bank Open Data", "https://data.worldbank.org/", "KOWALSKI_M",
    "Education, poverty, population, health, development", "Education, human development",
    { wavePriority: 1, integrationMethod: "REST API", integration: "LIVE_API", status: "UNVERIFIED", accessNote: "Operational adapter available through C1-DFC-003. Retrieved observations remain unverified; documented API with nearly 16,000 indicator time series." }),
  connector("M-UIS", "UNESCO Institute for Statistics", "https://databrowser.uis.unesco.org/", "KOWALSKI_M",
    "Education, literacy, research, culture", "Knowledge, education, science",
    { wavePriority: 2, integrationMethod: "API / dataset" }),
  connector("M-WHO", "WHO Global Health Observatory", "https://www.who.int/data/gho", "KOWALSKI_M",
    "Health, mortality, disease, healthcare", "Health, wellbeing",
    { wavePriority: 3, integrationMethod: "OData API", integration: "LIVE_API", status: "UNVERIFIED", accessNote: "Operational adapter available through C1-DFC-003. Ambiguous subgroup responses fail closed; retrieved observations remain unverified." }),
  connector("M-OECD", "OECD Data Explorer", "https://data.oecd.org/", "KOWALSKI_M",
    "Education, social outcomes, governance, productivity", "Education, institutional performance"),
  connector("M-UNDP", "UNDP Human Development Data", "https://hdr.undp.org/data-center", "KOWALSKI_M",
    "Human development, life expectancy, education, income", "Human development",
    { wavePriority: 4, integrationMethod: "Dataset" }),
  connector("M-ILO", "ILO Statistics", "https://ilostat.ilo.org/data/", "KOWALSKI_M",
    "Employment, labour, wages, working conditions", "Human development, economic participation"),
  connector("M-WVS", "World Values Survey", "https://www.worldvaluessurvey.org/", "KOWALSKI_M",
    "Human values, attitudes and social beliefs", "Values, social understanding",
    { wavePriority: 6, integrationMethod: "Dataset import", accessNote: SURVEY_ACCESS }),
  connector("M-ESS", "European Social Survey", "https://www.europeansocialsurvey.org/", "KOWALSKI_M",
    "Trust, attitudes, behaviour and wellbeing", "Trust, social cognition", { accessNote: SURVEY_ACCESS }),
  connector("M-AFRO", "Afrobarometer", "https://www.afrobarometer.org/", "KOWALSKI_M",
    "Public opinion, institutional trust and governance", "Trust, governance", { accessNote: SURVEY_ACCESS }),
  connector("M-LATINO", "Latinobarómetro", "https://www.latinobarometro.org/", "KOWALSKI_M",
    "Public opinion and social attitudes", "Trust, social understanding", { accessNote: SURVEY_ACCESS }),
  connector("M-WHR", "World Happiness Report data", "https://www.worldhappiness.report/", "KOWALSKI_M",
    "Life evaluation and subjective wellbeing", "Happiness",
    { accessNote: "Measures reported wellbeing, not objective wisdom." }),
  connector("M-OWID", "Our World in Data", "https://ourworldindata.org/", "KOWALSKI_M",
    "Curated global health, education, environment and social datasets", "Cross-domain indicators",
    {
      integration: "SNAPSHOT",
      status: "UNVERIFIED",
      integrationMethod: "Dataset snapshot",
      accessNote: "CC BY 4.0. The energy dataset snapshot (retrieved 2026-11-29) currently supplies K-Energy observations only.",
    }),
  connector("M-OPENALEX", "OpenAlex", "https://openalex.org/", "KOWALSKI_M",
    "Scientific publications, authors, institutions and citations", "Science, research activity",
    { wavePriority: 5, integrationMethod: "REST API", integration: "LIVE_API", status: "UNVERIFIED", accessNote: "Operational adapter available through C1-DFC-003. Publication counts measure research activity, not scientific truth." }),
  connector("M-EPMC", "Europe PMC", "https://europepmc.org/", "KOWALSKI_M",
    "Biomedical literature and research metadata", "Scientific knowledge"),
  connector("M-PUBMED", "PubMed", "https://pubmed.ncbi.nlm.nih.gov/", "KOWALSKI_M",
    "Biomedical research publications", "Scientific evidence"),

  // Kardashev K — non-living technology. AI performance is never evidence of human cognition.
  connector("K-IEA", "International Energy Agency (IEA)", "https://www.iea.org/data-and-statistics", "KARDASHEV_K",
    "Global energy production, consumption, balances, technology and efficiency", "Energy capacity, energy control",
    { accessNote: "Separate licensing and access model; not unrestricted open API data." }),
  connector("K-EIA", "US Energy Information Administration (EIA)", "https://www.eia.gov/opendata/", "KARDASHEV_K",
    "Electricity, oil, gas, coal, generation and power flows", "Energy production, infrastructure",
    { wavePriority: 7, integrationMethod: "REST API", accessNote: "International estimates must be distinguished from direct survey observations. Reaches CivScore indirectly via the Our World in Data snapshot." }),
  connector("K-EMBER", "Ember Energy", "https://ember-energy.org/data/", "KARDASHEV_K",
    "Electricity generation, capacity, demand and emissions", "Electricity, renewable capacity",
    { wavePriority: 8, integrationMethod: "API / CSV" }),
  connector("K-UNSD", "UN Statistics Division — Energy", "https://unstats.un.org/unsd/energystats/data/", "KARDASHEV_K",
    "International energy production, trade, conversion and consumption", "Global energy accounting",
    { wavePriority: 9, integrationMethod: "SDMX API" }),
  connector("K-IRENA", "IRENA Statistics", "https://www.irena.org/Data", "KARDASHEV_K",
    "Renewable energy capacity, deployment and generation", "Renewable infrastructure"),
  connector("K-EI", "Energy Institute Statistical Review", "https://www.energyinst.org/statistical-review", "KARDASHEV_K",
    "Historical global energy statistics", "Long-term energy development",
    { accessNote: "Reaches CivScore indirectly via the Our World in Data snapshot." }),
  connector("K-ITU", "International Telecommunication Union (ITU)", "https://www.itu.int/itu-d/sites/statistics/", "KARDASHEV_K",
    "Internet access, telecommunications, broadband and digital infrastructure", "Digital infrastructure",
    { wavePriority: 10, integrationMethod: "DataHub / dataset", accessNote: "Measures digital infrastructure, not AI intelligence." }),
  connector("K-UNIDO", "UNIDO Statistics", "https://stat.unido.org/", "KARDASHEV_K",
    "Industrial production, manufacturing and industrial capacity", "Industrial capability",
    { wavePriority: 12, integrationMethod: "REST API" }),
  connector("K-AIINDEX", "Stanford AI Index", "https://hai.stanford.edu/ai-index", "KARDASHEV_K",
    "AI technical performance, investment, research, adoption and responsible AI", "AI capability",
    { wavePriority: 11, integrationMethod: "Dataset import" }),
  connector("K-OECDAI", "OECD AI Policy Observatory", "https://oecd.ai/", "KARDASHEV_K",
    "AI policies, governance and AI-related incidents", "AI governance and deployment"),
  connector("K-AIM", "OECD AI Incidents Monitor", "https://oecd.ai/en/site/incidents/data", "KARDASHEV_K",
    "Reported AI incidents and associated information", "AI risk and reliability"),
  connector("K-NATURE", "Nature (technology research)", "https://www.nature.com/", "KARDASHEV_K",
    "Published research on emerging technologies", "Technology evidence"),
  connector("K-NASA", "NASA", "https://www.nasa.gov/", "KARDASHEV_K",
    "Space infrastructure, missions and space technology", "Space technology"),
  connector("K-ESA", "European Space Agency", "https://www.esa.int/", "KARDASHEV_K",
    "Space systems, satellites and exploration infrastructure", "Space capability"),
  connector("K-ORNL", "Oak Ridge National Laboratory", "https://www.ornl.gov/", "KARDASHEV_K",
    "Supercomputing, materials, energy and engineering research", "Computing and engineering"),

  // Interaction — effects between living and technological systems. Never merges M and K.
  connector("I-ILO", "International Labour Organization", "https://www.ilo.org/", "INTERACTION",
    "Automation, employment and labour displacement", "Technology → employment"),
  connector("I-WHO", "WHO Data", "https://www.who.int/data", "INTERACTION",
    "Health outcomes, healthcare technology and exposure", "Technology → health"),
  connector("I-IEA", "IEA", "https://www.iea.org/data-and-statistics", "INTERACTION",
    "Energy access, affordability and consumption", "Infrastructure → population",
    { accessNote: "Separate licensing and access model; not unrestricted open API data." }),
  connector("I-ITU", "ITU", "https://www.itu.int/", "INTERACTION",
    "Digital access and connectivity", "Technology → human access"),
  connector("I-UNEP", "UN Environment Programme", "https://www.unep.org/explore-topics", "INTERACTION",
    "Pollution, resource use and environmental impacts", "Technology → environment"),
  connector("I-IPCC", "IPCC", "https://www.ipcc.ch/", "INTERACTION",
    "Climate risks, impacts and adaptation", "Technology and human activity → climate"),
  connector("I-NASAEARTH", "NASA Earth Science", "https://www.nasa.gov/earth/", "INTERACTION",
    "Environmental observations and remote sensing", "Human activity → Earth systems"),
  connector("I-OECDDT", "OECD Digital Transformation", "https://www.oecd.org/en/topics/digital-transformation.html", "INTERACTION",
    "Digital adoption, productivity and societal effects", "Technology ↔ society"),
  connector("I-OECDAI", "OECD AI Observatory", "https://www.oecd.ai/", "INTERACTION",
    "AI deployment, policy and governance", "AI → human institutions"),
];

/** Separate K components. Their raw units are never summed. */
export const K_COMPONENTS = [
  { id: "K-Energy", measures: "Harnessed and controlled energy" },
  { id: "K-AI", measures: "Measured AI system capabilities" },
  { id: "K-Computing", measures: "Computing capacity and performance" },
  { id: "K-Robotics", measures: "Robotic and automated system capability" },
  { id: "K-Industry", measures: "Manufacturing and industrial capacity" },
  { id: "K-Infrastructure", measures: "Transport, communications and power infrastructure" },
  { id: "K-Space", measures: "Operational space infrastructure" },
  { id: "K-Resilience", measures: "Reliability, redundancy and recovery" },
] as const;

export const PIPELINE = [
  "Source", "Dataset", "Observation", "Parameter", "Evidence", "Assessment", "Score",
] as const;

/** Standard record for every incoming statistic (§6). */
export interface StatisticRecord {
  record_id: string;
  source: {
    provider: string;
    dataset: string;
    source_url: string;
    source_record_id: string;
  };
  classification: {
    entity_class: "LIVING" | "NON_LIVING";
    measurement_system: MeasurementSystem;
    domain: string;
    parameter_id: string;
  };
  observation: {
    entity: string;
    /** Missing data is null, never zero. */
    value: number | null;
    unit: string;
    period: string;
    geography: string;
  };
  quality: {
    status: SourceStatus;
    evidence_grade: "E0" | "E1" | "E2" | "E3" | "E4" | "E5";
    confidence: number | null;
    freshness: "CURRENT" | "STALE" | "UNKNOWN";
  };
  provenance: {
    retrieved_at: string | null;
    method: string;
    connector_version: string;
    transformation_version: string;
  };
}

const PARAMETER_PREFIX: Record<MeasurementSystem, string> = {
  KOWALSKI_M: "M",
  KARDASHEV_K: "K",
  INTERACTION: "I",
};

/**
 * Admission check for incoming statistics. Throws on records that would
 * break separation or traceability; returns the record unchanged otherwise.
 */
export function validateStatisticRecord(record: StatisticRecord): StatisticRecord {
  if (!/^C1-STAT-\d{6,}$/.test(record.record_id)) {
    throw new TypeError("record_id must follow C1-STAT-000000");
  }
  const { source, classification, observation, quality, provenance } = record;
  if (!source.provider || !source.dataset || !source.source_url || !source.source_record_id) {
    throw new TypeError("Every statistic must identify its provider, dataset, URL and source record");
  }
  const { measurement_system: system, entity_class: entityClass, parameter_id: parameterId } = classification;
  if (system === "KOWALSKI_M" && entityClass !== "LIVING") {
    throw new TypeError("Kowalski statistics must describe living entities");
  }
  if (system === "KARDASHEV_K" && entityClass !== "NON_LIVING") {
    throw new TypeError("Kardashev statistics must describe non-living entities");
  }
  // A statistic feeds a parameter; it can never write K, M or A directly.
  if (!new RegExp(`^${PARAMETER_PREFIX[system]}_[A-Z]+_\\d{3}$`).test(parameterId)) {
    throw new TypeError(`parameter_id ${parameterId} is not a ${PARAMETER_PREFIX[system]}_ parameter`);
  }
  if (observation.value !== null && !Number.isFinite(observation.value)) {
    throw new RangeError("Observation value must be finite or null");
  }
  if (observation.value === null && (quality.status === "VERIFIED" || quality.status === "LIVE")) {
    throw new TypeError("A missing observation cannot be LIVE or VERIFIED");
  }
  if (quality.confidence !== null && !(quality.confidence >= 0 && quality.confidence <= 1)) {
    throw new RangeError("Confidence must be between 0 and 1");
  }
  if (quality.status !== "SIMULATED" && quality.status !== "UNAVAILABLE" && !provenance.retrieved_at) {
    throw new TypeError("Retrieved statistics must record retrieved_at");
  }
  return record;
}

export function connectorsFor(system: MeasurementSystem): StatisticsConnector[] {
  return STATISTICS_CONNECTORS.filter((item) => item.system === system);
}
