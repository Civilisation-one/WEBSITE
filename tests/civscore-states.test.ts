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
  assert.match(information, /Not yet scored/);\n  assert.match(information, /Kowalski M · Human/);\n  assert.match(information, /Kardashev K · Technology/);\n  assert.match(information, /Asymmetry/);\n  assert.match(information, /Unavailable/);\n  assert.match(information, /No country score/);
  assert.doesNotMatch(information, /undefined|null/);
});
