import assert from "node:assert/strict";
import { test } from "node:test";

import { clampNumber, parseNumber } from "@/lib/number-input";

test("typed numbers are read, and an empty or invalid field changes nothing", () => {
  assert.equal(parseNumber(" 100,000 "), 100_000);
  assert.equal(parseNumber("0"), 0);
  assert.equal(parseNumber(""), null);
  assert.equal(parseNumber("12abc"), null);
  assert.equal(clampNumber(0, 100, 60_000), 100);
  assert.equal(clampNumber(41.6, 1, 100), 42);
});
