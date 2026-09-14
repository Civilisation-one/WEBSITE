import assert from "node:assert/strict";
import test from "node:test";
import rawNodes from "../data/civscore-nodes.json";
import { normaliseCivScoreNodes } from "../lib/civscore/nodes";

test("transforms valid CivScore node coordinates and metadata", () => {
  const nodes = normaliseCivScoreNodes([
    {
      country_id: "GB",
      country_name: "United Kingdom",
      iso2: "GB",
      status: "UN_MEMBER_STATE",
      cv_score: 72,
      latitude: 55.3781,
      longitude: -3.436,
    },
  ]);

  assert.deepEqual(nodes, [
    {
      id: "GB",
      name: "United Kingdom",
      nodeName: null,
      iso2: "GB",
      latitude: 55.3781,
      longitude: -3.436,
      nodeType: "UN Member State",
      status: "UN_MEMBER_STATE",
      score: 72,
    },
  ]);
});

test("filters invalid, missing and duplicate node locations", () => {
  const nodes = normaliseCivScoreNodes([
    { country_id: "OK", country_name: "Valid", latitude: 10, longitude: 20 },
    { country_id: "OK", country_name: "Duplicate id", latitude: 11, longitude: 21 },
    { country_id: "COORD", country_name: "Duplicate coordinate", latitude: 10, longitude: 20 },
    { country_id: "LAT", country_name: "Bad latitude", latitude: 91, longitude: 20 },
    { country_id: "LNG", country_name: "Bad longitude", latitude: 10, longitude: -181 },
    { country_id: "MISSING", country_name: "Missing coordinate", latitude: 10 },
    null,
  ]);

  assert.equal(nodes.length, 1);
  assert.equal(nodes[0]?.id, "OK");
});

test("all source CivScore locations normalise safely", () => {
  const nodes = normaliseCivScoreNodes(rawNodes);
  const unitedKingdom = nodes.find((node) => node.id === "GB");

  assert.equal(rawNodes.length, 200);
  assert.equal(nodes.length, 200);
  assert.equal(new Set(nodes.map((node) => node.id)).size, nodes.length);
  assert.deepEqual(
    {
      capital: unitedKingdom?.nodeName,
      latitude: unitedKingdom?.latitude,
      longitude: unitedKingdom?.longitude,
    },
    { capital: "London", latitude: 51.501941, longitude: -0.118668 },
  );
});
