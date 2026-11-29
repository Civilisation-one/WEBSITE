import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  GlobeEmptyState,
  GlobeLoadingState,
  NodeInformation,
} from "../components/civscore/CivScoreStates";

test("renders globe loading and empty states", () => {
  const loading = renderToStaticMarkup(createElement(GlobeLoadingState));
  const empty = renderToStaticMarkup(createElement(GlobeEmptyState));

  assert.match(loading, /Initializing CivScore globe/);
  assert.match(empty, /No valid CivScore nodes are available/);
});

test("renders only available node information", () => {
  const information = renderToStaticMarkup(
    createElement(NodeInformation, {
      node: {
        id: "GB",
        name: "United Kingdom",
        nodeName: "London",
        iso2: "GB",
        latitude: 55.3781,
        longitude: -3.436,
        nodeType: "UN member state",
        status: "UN_MEMBER_STATE",
        score: null,
      },
    }),
  );

  assert.match(information, /United Kingdom/);
  assert.match(information, /London/);
  assert.match(information, /UN_MEMBER_STATE/);
  assert.match(information, /Not yet scored/);
  assert.match(information, /KKF-002 measurements for United Kingdom/);
  assert.match(information, /Kowalski M · Human/);
  assert.match(information, /Kardashev K_E · Energy/);
  assert.match(information, /Our World in Data/);
  assert.match(information, /Asymmetry/);
  assert.match(information, /ENERGY DATA ONLY/);
  assert.match(information, /Unavailable/);
  assert.match(information, /No country score/);
  assert.doesNotMatch(information, /undefined|null/);
});
