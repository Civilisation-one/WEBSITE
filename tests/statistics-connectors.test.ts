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

test("live connector probe validates open API observations and marks failures unavailable", async () => {
  const { fetchLiveConnectors } = await import("../lib/connectors/live");
  const mockFetch: typeof fetch = async (input) => {
    const url = String(input);
    if (url.includes("api.worldbank.org")) {
      return new Response(JSON.stringify([{}, [{ value: 8142056446, date: "2024", countryiso3code: "WLD" }]]), { status: 200 });
    }
    if (url.includes("api.uis.unesco.org")) {
      return new Response(JSON.stringify({ records: [{ indicatorId: "ROFST.1.CP", geoUnit: "USA", year: 2022, value: 0.91 }] }), { status: 200 });
    }
    if (url.includes("ghoapi.azureedge.net")) {
      return new Response(JSON.stringify({ value: [{ Id: 1, IndicatorCode: "WHOSIS_000001", SpatialDim: "GLOBAL", TimeDim: 2021, NumericValue: 71.4 }] }), { status: 200 });
    }
    if (url.includes("ourworldindata.org")) {
      return new Response("entity,code,year,total_energy_supply_twh\nWorld,OWID_WRL,2024,183000\n", { status: 200 });
    }
    if (url.includes("api.openalex.org")) {
      return new Response(JSON.stringify({ meta: { count: 265000000 } }), { status: 200 });
    }
    if (url.includes("eutils.ncbi.nlm.nih.gov")) {
      return new Response(JSON.stringify({ esearchresult: { count: "9874694" } }), { status: 200 });
    }
    if (url.includes("eonet.gsfc.nasa.gov")) {
      return new Response(JSON.stringify({ events: [{ id: "EONET_1" }, { id: "EONET_2" }] }), { status: 200 });
    }
    return new Response("Upstream timeout", { status: 504 });
  };

  const payload = await fetchLiveConnectors(mockFetch);
  assert.equal(payload.summary.total, STATISTICS_CONNECTORS.length);
  assert.equal(payload.summary.live, 8);
  assert.equal(payload.summary.unavailable, 1);
  assert.equal(payload.summary.notConnected, 30);

  const wb = payload.connectors.find((item) => item.id === "M-WB")!;
  assert.equal(wb.status, "LIVE");
  assert.equal(wb.integration, "LIVE_API");
  assert.equal(wb.record?.observation.value, 8142056446);

  const epmc = payload.connectors.find((item) => item.id === "M-EPMC")!;
  assert.equal(epmc.status, "UNAVAILABLE");
  assert.equal(epmc.record, null);

  const iea = payload.connectors.find((item) => item.id === "K-IEA")!;
  assert.equal(iea.status, null);
  assert.equal(iea.integration, "NOT_CONNECTED");
});

test("country live CivScore keeps infrastructure K_E separate from human indicators", async () => {
  const { fetchCountryLiveCivScore } = await import("../lib/connectors/country-live");
  const mockFetch: typeof fetch = async (input) => {
    const url = String(input);
    if (url.includes("ourworldindata.org")) {
      return new Response("entity,code,year,total_energy_supply_twh\nUnited Kingdom,GBR,2025,1950\n", { status: 200 });
    }
    if (url.includes("SP.POP.TOTL")) {
      return new Response(JSON.stringify([{}, [{ value: 68350000, date: "2024" }]]), { status: 200 });
    }
    if (url.includes("SP.DYN.LE00.IN")) {
      return new Response(JSON.stringify([{}, [{ value: 81.2, date: "2023" }]]), { status: 200 });
    }
    if (url.includes("ghoapi.azureedge.net")) {
      return new Response(JSON.stringify({ value: [{ TimeDim: 2021, NumericValue: 80.7 }] }), { status: 200 });
    }
    if (url.includes("api.uis.unesco.org")) {
      return new Response(JSON.stringify({ records: [{ year: 2023, value: 0.94 }] }), { status: 200 });
    }
    return new Response("Not found", { status: 404 });
  };

  const payload = await fetchCountryLiveCivScore("GB", mockFetch);
  assert.equal(payload.iso2, "GB");
  assert.equal(payload.iso3, "GBR");
  assert.equal(payload.infrastructure.source, "LIVE_API");
  assert.equal(payload.infrastructure.year, 2025);
  assert.equal(payload.infrastructure.energyTWh, 1950);
  assert.ok(payload.infrastructure.energyIndex !== null);
  assert.equal(payload.humanIndicators.length, 4);
  assert.equal(payload.humanIndicators[0].connectorId, "M-WB");
});
