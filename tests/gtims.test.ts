import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildDashboard, validateThreat, prioritise, assignLevel, calibration, resolve, resolvesAt,
  buildGraph, cascades, appendRevision, verifyLog, estimateFromAdmission, applyAdmission,
  type ThreatRecord, type Forecast, type GtimsAdmission,
} from "../lib/gtims";

const feed = JSON.parse(readFileSync(new URL("../data/gtims-feed.example.json", import.meta.url), "utf8"));
const clone = <T>(x: T): T => structuredClone(x);
/** Example feed is advisory; most tests exercise the verified path. */
const asVerified = (rs: ThreatRecord[]) => rs.map((r) => ({ ...clone(r), probabilities: r.probabilities.map((p) => ({ ...p, standing: "verified" as const })) }));
const advisoryRecords: ThreatRecord[] = feed.records;
const records: ThreatRecord[] = asVerified(advisoryRecords);

test("example records validate without errors", () => {
  for (const r of records) {
    const errs = validateThreat(r).filter((i) => i.severity === "error");
    assert.deepEqual(errs, [], r.id);
  }
});

test("perception can never be a probability estimate", () => {
  const r = clone(records[0]);
  (r.probabilities[0] as unknown as { kind: string }).kind = "perception";
  const v = buildDashboard([r], feed.thresholds, "1y");
  assert.equal(v.rows[0].vector.P, null);
  assert.equal(v.rows[0].level.level, "insufficient");
});

test("invalid intervals and unknown sources are errors; failing records are withheld, not dropped", () => {
  const r = clone(records[1]);
  r.probabilities[0].low = 0.9;
  r.probabilities[0].sourceIds = ["nope"];
  const issues = validateThreat(r).filter((i) => i.severity === "error").map((i) => i.message);
  assert.ok(issues.some((m) => m.includes("low <= mid <= high")));
  assert.ok(issues.some((m) => m.includes("unknown source")));
  const v = buildDashboard([r, records[0]], feed.thresholds, "1y");
  assert.equal(v.rows.length, 1);
  assert.equal(v.withheld[0].id, r.id);
});

test("catastrophic floor pins irreversible low-probability threats first", () => {
  const order = prioritise(records, "1y");
  assert.equal(order[0].threatId, "EXAMPLE-NAT-001");
  assert.equal(order[0].catastrophicFloor, true);
});

test("levels use pre-registered thresholds and upper bound; deteriorating never shows managed", () => {
  const geo = clone(records[0]);
  assert.equal(assignLevel(geo, "1y", feed.thresholds).level, "high"); // high=0.18 >= 0.15
  geo.probabilities[0] = { ...geo.probabilities[0], low: 0, mid: 0.01, high: 0.02 };
  assert.equal(assignLevel(geo, "1y", feed.thresholds).level, "elevated");
  assert.equal(assignLevel(geo, "5y", feed.thresholds).level, "insufficient");
  geo.confidence = 0.1;
  assert.equal(assignLevel(geo, "1y", feed.thresholds).level, "insufficient");
});

test("cascade graph is cycle-safe", () => {
  const a = clone(records[0]), b = clone(records[1]);
  b.dependencies = [{ targetThreatId: a.id, relation: "amplifies", strength: 0.5, sourceIds: ["src-placeholder"] }];
  const paths = cascades(buildGraph([a, b]), a.id);
  assert.deepEqual(paths.map((p) => p.path), [[a.id, b.id]]);
  assert.ok(Math.abs(paths[0].strength - 0.6) < 1e-12);
});

test("calibration: Brier and log score", () => {
  const base: Omit<Forecast, "id" | "probability"> = {
    threatId: "x", question: "q", horizon: "24h", issuedAt: "2026-01-01T00:00:00Z",
    resolvesAt: resolvesAt("2026-01-01T00:00:00Z", "24h"), forecaster: "m1",
  };
  const fs = [
    resolve({ ...base, id: "a", probability: 0.8 }, 1, "s"),
    resolve({ ...base, id: "b", probability: 0.2 }, 0, "s"),
  ];
  const c = calibration(fs, "m1");
  assert.equal(c.n, 2);
  assert.ok(Math.abs(c.brier! - 0.04) < 1e-12);
  assert.ok(Math.abs(c.logScore! - Math.log(0.8)) < 1e-12);
  assert.throws(() => resolve(fs[0], 0, "s"));
  assert.equal(base.resolvesAt, "2026-01-02T00:00:00.000Z");
});

test("revision log is hash-chained and detects tampering", async () => {
  let log = await appendRevision([], clone(records[1]), "marek", "initial");
  const r2 = clone(records[1]); r2.trend = "deteriorating";
  log = await appendRevision(log, r2, "marek", "trend changed after new grid data");
  assert.deepEqual(log[1].changedFields, ["trend"]);
  assert.deepEqual(await verifyLog(log), { ok: true });
  await assert.rejects(appendRevision(log, r2, "marek", "noop"));
  log[0].record.confidence = 0.99;
  assert.deepEqual(await verifyLog(log), { ok: false, brokenAt: 0 });
});

test("advisory estimates are shown but never set level or rank", () => {
  const v = buildDashboard(advisoryRecords, feed.thresholds, "1y");
  for (const row of v.rows) {
    assert.equal(row.level.level, "insufficient");
    assert.match(row.level.basis, /only advisory/);
    assert.equal(row.vector.P, null);
    assert.equal(row.advisory?.standing, "advisory");
  }
});

test("gate conformance vectors: only 'allow' becomes an estimate, standing copied exactly", () => {
  // Copied from civ-intelligence-layer contracts/fixtures/gtims-001/vectors.json
  const vectors = JSON.parse(readFileSync(new URL("./fixtures/gtims-001-vectors.json", import.meta.url), "utf8")) as { name: string; expected: GtimsAdmission }[];
  const got = Object.fromEntries(vectors.map((v) => [v.name, estimateFromAdmission(v.expected)]));
  assert.ok(got.allow_advisory_model_estimate.ok && got.allow_advisory_model_estimate.estimate.standing === "advisory");
  assert.ok(got.allow_verified_estimate.ok && got.allow_verified_estimate.estimate.standing === "verified");
  assert.equal(got.defer_pending_info_hazard_review.ok, false);
  assert.equal(got.deny_unrouted_model_output.ok, false);
});

test("applyAdmission checks threat id and admission reference, and verified estimates then drive the level", () => {
  const vectors = JSON.parse(readFileSync(new URL("./fixtures/gtims-001-vectors.json", import.meta.url), "utf8")) as { name: string; expected: GtimsAdmission }[];
  const adm = vectors.find((v) => v.name === "allow_verified_estimate")!.expected;
  const target = { ...clone(advisoryRecords[1]), id: adm.threatId };
  const { record, applied } = applyAdmission(target, adm);
  assert.ok(applied);
  assert.equal(assignLevel(record, "1y", feed.thresholds).level, "elevated"); // upper 0.25 vs THR-INF elevated 0.1
  assert.equal(applyAdmission(advisoryRecords[1], adm).applied, false);
  assert.equal(applyAdmission(target, { ...adm, proposalSha256: "0".repeat(64) }).applied, false);
});

test("GET /api/gtims returns the view model and rejects unknown horizons", async () => {
  const { GET } = await import("../app/api/gtims/route");
  const ok = await GET(new Request("http://localhost/api/gtims?horizon=1y"));
  assert.equal(ok.status, 200);
  const body = await ok.json();
  assert.equal(body.example, true);
  assert.equal(body.horizon, "1y");
  assert.equal(body.rows.length, 3);
  const bad = await GET(new Request("http://localhost/api/gtims?horizon=2y"));
  assert.equal(bad.status, 400);
});
