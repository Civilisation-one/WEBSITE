import assert from "node:assert/strict";
import test from "node:test";
import { normalizedAccessMaxAge } from "../lib/auth-cookies";

test("access cookie lifetime follows the provider within safe bounds", () => {
  assert.equal(normalizedAccessMaxAge(3600), 3600);
  assert.equal(normalizedAccessMaxAge(30), 60);
  assert.equal(normalizedAccessMaxAge(60 * 60 * 48), 60 * 60 * 24);
  assert.equal(normalizedAccessMaxAge(3600.9), 3600);
});

test("invalid access cookie lifetimes are rejected", () => {
  for (const value of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(() => normalizedAccessMaxAge(value), /Invalid access-token lifetime/);
  }
});
