import { test } from "node:test";
import assert from "node:assert/strict";
import { settings, type C } from "../api/core";
test("safe, configurable practice limits", () => {
  assert.deepEqual(
    settings({ env: { MAX_COUNT: "-1", MAX_MINUTES: "0", POINTS: "2" } } as C),
    { count: 100, minutes: 180, points: 2 },
  );
});
