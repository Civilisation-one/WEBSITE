import energyData from "../../data/civscore-energy.json";
import globalEnergyData from "../../data/civscore-global-energy.json";
import { annualEnergyToWatts, calculateEnergyIndex, calculateKardashev } from "../kkf";
import type { KardashevResult } from "../kkf";
import { validateStatisticRecord, type StatisticRecord } from "../connectors/statistics";

export interface CountryEnergyRecord {
  iso3: string;
  year: number;
  primaryEnergyTWh: number;
}

export const ENERGY_SOURCE = energyData.source;

const countries = energyData.countries as Record<string, CountryEnergyRecord>;

export function getCountryEnergyRecord(iso2: string | null): CountryEnergyRecord | null {
  return iso2 ? countries[iso2.toUpperCase()] ?? null : null;
}

/**
 * K_E for a country's national energy system: a non-living infrastructure
 * entity, never the country's people. The compiled public dataset is the
 * independent assessor. Only the energy component is filled; technology
 * capability domains stay unassessed, so no composite K exists.
 */
export function calculateCountryEnergyK(iso2: string | null): KardashevResult {
  const record = getCountryEnergyRecord(iso2);
  if (!iso2 || !record) return calculateKardashev(null);
  const code = iso2.toUpperCase();
  return calculateKardashev({
    assessmentId: `owid-energy:${code}:${record.year}`,
    entityId: `energy-system:${code}`,
    entityClass: "NON_LIVING_INFRASTRUCTURE",
    assessedAt: `${ENERGY_SOURCE.retrievedAt}T00:00:00Z`,
    periodStart: `${record.year}-01-01T00:00:00Z`,
    periodEnd: `${record.year}-12-31T23:59:59Z`,
    controlledPowerWatts: annualEnergyToWatts(record.primaryEnergyTWh),
    capabilities: [],
    assessorId: "owid-energy-data",
    independent: true,
  });
}

const RECORD_ORDER = Object.keys(countries).sort();

/** The country's energy figure as a C1-DFC-002 statistic record (Source → Observation). */
export function countryEnergyStatisticRecord(iso2: string | null): StatisticRecord | null {
  const record = getCountryEnergyRecord(iso2);
  if (!iso2 || !record) return null;
  const code = iso2.toUpperCase();
  return validateStatisticRecord({
    record_id: `C1-STAT-${String(RECORD_ORDER.indexOf(code) + 1).padStart(6, "0")}`,
    source: {
      provider: "Our World in Data",
      dataset: "Energy dataset",
      source_url: ENERGY_SOURCE.url,
      source_record_id: `${record.iso3}:${record.year}:${ENERGY_SOURCE.variable}`,
    },
    classification: {
      entity_class: "NON_LIVING",
      measurement_system: "KARDASHEV_K",
      domain: "ENERGY",
      parameter_id: "K_ENE_001",
    },
    observation: {
      entity: `energy-system:${code}`,
      value: record.primaryEnergyTWh,
      unit: "TWh/year",
      period: String(record.year),
      geography: code,
    },
    quality: { status: "UNVERIFIED", evidence_grade: "E2", confidence: null, freshness: "UNKNOWN" },
    provenance: {
      retrieved_at: `${ENERGY_SOURCE.retrievedAt}T00:00:00Z`,
      method: "Dataset snapshot",
      connector_version: "1.0",
      transformation_version: "1.0",
    },
  });
}

export interface GlobalEnergyPoint {
  year: number;
  primaryEnergyTWh: number;
  /** Classical energy index K_E of the world energy system. */
  energyIndex: number;
}

/** World K_E per year: the only collective global value KKF-002 can publish today. */
export function globalEnergyKSeries(): GlobalEnergyPoint[] {
  return globalEnergyData.series.map(({ year, primaryEnergyTWh }) => ({
    year,
    primaryEnergyTWh,
    energyIndex: calculateEnergyIndex(annualEnergyToWatts(primaryEnergyTWh)),
  }));
}

export interface CountryEnergyAverage {
  /** Unweighted mean of country K_E values: each country counts once. */
  mean: number;
  countries: number;
  years: number[];
}

/**
 * Mean of the published country K_E values. A between-country comparison,
 * not the collective global score: averaging logarithms weights every
 * country equally regardless of size.
 */
export function countryEnergyAverage(): CountryEnergyAverage {
  const values = Object.keys(countries)
    .map((iso2) => calculateCountryEnergyK(iso2).energyIndex)
    .filter((value): value is number => value !== null);
  return {
    mean: values.reduce((sum, value) => sum + value, 0) / values.length,
    countries: values.length,
    years: [...new Set(Object.values(countries).map((record) => record.year))].sort(),
  };
}
