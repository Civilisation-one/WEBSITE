import assert from "node:assert/strict";
import test from "node:test";
import { createPayload } from "../lib/hubData";

test("Global Hub demo payload explicitly classifies every value as simulated", () => {
  const payload = createPayload();

  assert.equal(payload.dataStatus, "SIMULATED");
  assert.equal(payload.nodeCount, payload.nodes.length);
  assert.ok(payload.nodes.length > 0);
  assert.ok(payload.nodes.every((node) => node.dataStatus === "SIMULATED"));
  assert.ok(payload.alerts.every((alert) => alert.dataStatus === "SIMULATED"));
});

test("demo alerts never claim that verification or live synchronization occurred", () => {
  const payload = createPayload();
  const alertText = payload.alerts.map((alert) => alert.title + " " + alert.detail).join(" ");

  assert.match(alertText, /simulated/i);
  assert.doesNotMatch(alertText, /provenance chain passed validation/i);
  assert.doesNotMatch(alertText, /identities synchronized/i);
  assert.doesNotMatch(alertText, /require wisdom-score review/i);
});
