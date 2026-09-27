import assert from "node:assert/strict";
import test from "node:test";
import { createBrief, validateObservation, type Observation } from "../lib/vireax";

const observation = (id: string, sector: Observation["sector"], value: number): Observation => ({
  id, sector, metric: "Supply", value, unit: "L/day",
  observed_at: "2026-09-27T06:00:00.000Z", source_url: null,
  visibility: "private", created_at: "2026-09-27T06:00:00.000Z",
});
test("collective sharing requires explicit consent", () => {
  const payload = {
    sector: "water", metric: "Supply", value: 20, unit: "L/day",
    observedAt: new Date().toISOString(), visibility: "collective",
  };
  assert.throws(() => validateObservation(payload), /consent/i);
  assert.equal(validateObservation({ ...payload, shareConsent: true }).visibility, "collective");
});
test("brief requires independent sectors and hashes evidence values", () => {
  const a = observation("a", "water", 20);
  const b = observation("b", "energy", 30);
  assert.throws(() => createBrief([a, { ...b, sector: "water" }]), /two sectors/);
  const first = createBrief([a, b]);
  const reordered = createBrief([b, a]);
  assert.equal(first.evidence_hash, reordered.evidence_hash);
  assert.notEqual(first.evidence_hash, createBrief([a, { ...b, value: 31 }]).evidence_hash);
  assert.match(first.caveat, /does not establish correlation/);
});
