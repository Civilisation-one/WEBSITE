import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import Hub from "../components/Hub";

test("renders the homepage platform index with every functioning module route", () => {
  const markup = renderToStaticMarkup(Hub());

  assert.match(markup, /Platform Index/);
  assert.match(markup, /href="\/depin"/);
  assert.match(markup, /href="\/mirrorme"/);
  assert.match(markup, /href="\/dashboard\/civscore"/);
  assert.doesNotMatch(markup, /href="\/api-keys"/);
  assert.doesNotMatch(markup, /href="\/#audiences"/);
  assert.doesNotMatch(markup, />API Keys<\/a>|>Pitches<\/a>|>Global Hub<\/a>/);
  assert.doesNotMatch(markup, /audienceSection|globalHubSection|Explore the Global Hub/);
  assert.doesNotMatch(markup, /href="\/(thin-line-engine|vireax|login)"/);
  assert.doesNotMatch(markup, /The Thin Line Engine<\/strong>/);
  assert.doesNotMatch(markup, /QID Register/);
  assert.doesNotMatch(markup, /VIREÁX<\/a>/);
  assert.doesNotMatch(markup, /Register your node|Member registration/);
  assert.match(markup, /Main platform components/);
  assert.match(markup, /MKONE Router/);
  assert.match(markup, /Quantum AI \/ QVIREAX/);
  assert.match(markup, /Intent to auditable outcome/);
  assert.match(markup, /Action \/ Abstention/);
  assert.match(markup, /Signed Receipt/);
  assert.doesNotMatch(markup, /live score|active users|global ranking/i);
});
