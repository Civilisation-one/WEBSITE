import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import CivScorePage, { metadata } from "../app/dashboard/civscore/page";

test("renders the CivScore route in the WEBSITE shell", () => {
  const markup = renderToStaticMarkup(CivScorePage());

  assert.equal(metadata.title, "CivScore Globe | Civilisation.One");
  assert.match(markup, /CivScore interactive globe/);
  assert.match(markup, /Civilisation\.One/);
  assert.doesNotMatch(markup, /score cards|leaderboard|statistics table/i);
});
