import assert from "node:assert/strict";
import test from "node:test";
import {
  ConnectorNotConfiguredError,
  OPERATIONAL_CONNECTORS,
  retrieveConnectorObservation,
} from "../lib/connectors/operational";

function response(payload: unknown): Response {
  return new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } });
}
test("DFC-003 register exposes the first five M-source priorities", () => {
  assert.deepEqual(OPERATIONAL_CONNECTORS.map((item) => item.id), ["M-WB", "M-UIS", "M-WHO", "M-UNDP", "M-OPENALEX"]);
  assert.equal(OPERATIONAL_CONNECTORS.filter((item) => item.integration === "LIVE_API").length, 3);
});
test("World Bank adapter normalises population without promoting it to verified", async () => {
  const result = await retrieveConnectorObservation("M-WB", "GB", 2024, async () => response([{ page: 1 }, [{ value: 68350000 }]]));
  assert.equal(result.indicator, "SP.POP.TOTL");
  assert.equal(result.value, 68350000);
  assert.equal(result.status, "UNVERIFIED");
  assert.equal(result.evidenceGrade, "E2");
});
test("WHO adapter selects the requested country/year record", async () => {
  const result = await retrieveConnectorObservation("M-WHO", "GB", 2023, async () => response({ value: [{ NumericValue: "81.2", SpatialDim: "GBR", TimeDim: 2023 }] }));
  assert.equal(result.value, 81.2);
  assert.equal(result.unit, "years");
  assert.equal(result.status, "UNVERIFIED");
});
test("WHO adapter rejects ambiguous subgroup rows instead of selecting one silently", async () => {
  await assert.rejects(
    retrieveConnectorObservation("M-WHO", "GB", 2023, async () => response({
      value: [
        { NumericValue: "81.2", SpatialDim: "GBR", TimeDim: 2023, Dim1: "MLE" },
        { NumericValue: "83.1", SpatialDim: "GBR", TimeDim: 2023, Dim1: "FMLE" },
      ],
    })),
    /ambiguous/,
  );
});
test("OpenAlex adapter reports publication activity, not quality", async () => {
  const result = await retrieveConnectorObservation("M-OPENALEX", "GB", 2024, async () => response({ meta: { count: 123456 } }));
  assert.equal(result.indicator, "works_count");
  assert.equal(result.value, 123456);
  assert.equal(result.geography, null);
});
test("UIS and UNDP fail closed until their API contracts are configured", async () => {
  await assert.rejects(retrieveConnectorObservation("M-UIS", "GB", 2024, async () => response({})), ConnectorNotConfiguredError);
  await assert.rejects(retrieveConnectorObservation("M-UNDP", "GB", 2024, async () => response({})), ConnectorNotConfiguredError);
});
test("country and year inputs are validated before network access", async () => {
  let called = false;
  const fetchMock = async () => { called = true; return response({}); };
  await assert.rejects(retrieveConnectorObservation("M-WB", "GBR", 2024, fetchMock));
  await assert.rejects(retrieveConnectorObservation("M-WB", "GB", 1800, fetchMock));
  assert.equal(called, false);
});
