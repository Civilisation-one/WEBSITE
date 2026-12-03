import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import StatisticsCatalogue from "../components/civscore/StatisticsCatalogue";
import { countryEnergyStatisticRecord } from "../lib/civscore/energy";
import {
  connectorsFor,
  STATISTICS_CONNECTORS,
  validateStatisticRecord,
  type StatisticRecord,
} from "../lib/connectors/statistics";

test("registry holds 15 M, 15 K and 9 interaction candidates with unique ids", () => {
  assert.equal(connectorsFor("KOWALSKI_M").length, 15);
  assert.equal(connectorsFor("KARDASHEV_K").length, 15);
  assert.equal(connectorsFor("INTERACTION").length, 9);
  assert.equal(new Set(STATISTICS_CONNECTORS.map((item) => item.id)).size, STATISTICS_CONNECTORS.length);
  for (const item of STATISTICS_CONNECTORS) {
    assert.match(item.url, /^https:\/\//);
    assert.doesNotMatch(item.url, /utm_/);
  }
});

test("first integration wave is priorities 1–12, each with a method", () => {
  const wave = STATISTICS_CONNECTORS.filter((item) => item.wavePriority !== null);
  assert.deepEqual(wave.map((item) => item.wavePriority).sort((a, b) => a! - b!), Array.from({ length: 12 }, (_, i) => i + 1));
  assert.ok(wave.every((item) => item.integrationMethod));
});

test("adapter readiness is distinct from retrieved observation quality", () => {
  for (const item of STATISTICS_CONNECTORS) {
    if (item.integration === "NOT_CONNECTED") assert.equal(item.status, null, item.id);
    if (item.integration === "LIVE_API" && item.status === null) assert.ok(item.integrationMethod, item.id);
    assert.notEqual(item.status, "VERIFIED", `${item.id} has not passed validation`);
  }
  assert.equal(STATISTICS_CONNECTORS.find((item) => item.id === "M-WB")?.integration, "LIVE_API");
  assert.equal(STATISTICS_CONNECTORS.find((item) => item.id === "M-WB")?.status, null);
  assert.equal(STATISTICS_CONNECTORS.find((item) => item.id === "M-WHO")?.status, null);
  assert.equal(STATISTICS_CONNECTORS.find((item) => item.id === "M-OPENALEX")?.status, null);
});

const record = (): StatisticRecord => ({
  record_id: "C1-STAT-000001",
  source: { provider: "World Bank", dataset: "World Development Indicators", source_url: "https://data.worldbank.org/", source_record_id: "SE.ADT.LITR.ZS" },
  classification: { entity_class: "LIVING", measurement_system: "KOWALSKI_M", domain: "EDUCATION", parameter_id: "M_EDU_001" },
  observation: { entity: "POPULATION", value: null, unit: "percentage", period: "2025", geography: "GB" },
  quality: { status: "UNAVAILABLE", evidence_grade: "E2", confidence: null, freshness: "UNKNOWN" },
  provenance: { retrieved_at: null, method: "API", connector_version: "1.0", transformation_version: "1.0" },
});

test("statistic records keep missing as null and never write K, M or A directly", () => {
  assert.equal(validateStatisticRecord(record()).observation.value, null);
  const verifiedMissing = record();
  verifiedMissing.quality.status = "VERIFIED";
  assert.throws(() => validateStatisticRecord(verifiedMissing), /missing observation/);
  for (const parameterId of ["M", "K", "A", "K_ENE_001"]) {
    const direct = record();
    direct.classification.parameter_id = parameterId;
    assert.throws(() => validateStatisticRecord(direct), /parameter/);
  }
  const crossed = record();
  crossed.classification.entity_class = "NON_LIVING";
  assert.throws(() => validateStatisticRecord(crossed), /living entities/);
  const unretrieved = record();
  unretrieved.quality.status = "UNVERIFIED";
  assert.throws(() => validateStatisticRecord(unretrieved), /retrieved_at/);
});

test("country energy figures trace back to a valid source observation", () => {
  const gb = countryEnergyStatisticRecord("GB")!;
  assert.equal(gb.classification.parameter_id, "K_ENE_001");
  assert.equal(gb.classification.entity_class, "NON_LIVING");
  assert.equal(gb.quality.status, "UNVERIFIED");
  assert.match(gb.source.source_record_id, /^GBR:\d{4}:primary_energy_consumption$/);
  assert.equal(countryEnergyStatisticRecord("XK"), null);
});

test("catalogue renders all sources with tabs and no fabricated status", () => {
  const markup = renderToStaticMarkup(createElement(StatisticsCatalogue));
  for (const label of ["All Sources", "Kowalski M", "Kardashev K", "Interactions", "Data Quality"]) {
    assert.match(markup, new RegExp(label));
  }
  assert.match(markup, /World Bank Open Data/);
  assert.match(markup, /OECD AI Observatory/);
  assert.match(markup, /NOT CONNECTED/);
  assert.match(markup, /ADAPTER READY/);
  assert.doesNotMatch(markup, />VERIFIED</);
});
