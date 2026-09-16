import assert from "node:assert/strict";
import test from "node:test";
import { formatQid, isQid, normalizeEmail } from "../lib/qid";

test("QID accepts only the canonical immutable identifier shape", () => {
  const qid = "QID-C1-0123456789ABCDEF0123456789ABCDEF";
  assert.equal(isQid(qid), true);
  assert.equal(formatQid(qid), qid);
  assert.equal(isQid(qid.toLowerCase()), false);
  assert.equal(isQid("QID-C1-1234"), false);
});

test("email normalization is bounded and conservative", () => {
  assert.equal(normalizeEmail("  Member@Example.org "), "member@example.org");
  assert.equal(normalizeEmail("not-an-email"), null);
  assert.equal(normalizeEmail("a".repeat(250) + "@x.test"), null);
});
