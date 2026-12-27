import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluate } from "../scoring";
const r = { currentMax: 50, current: 35, minimum: 0, target: 4 };
test("grade boundaries use exact weighted totals", () => {
  assert.deepEqual(evaluate(r, 30, 21), {
    sum: 70,
    grade: 4,
    pass: true,
    final: 35,
    finalMax: 50,
    goals: [15, 21, null],
  });
  assert.equal(evaluate(r, 30, 30).sum, 85);
  for (const [sum, grade] of [
    [59.99, 2],
    [60, 3],
    [69.99, 3],
    [70, 4],
    [89.99, 4],
    [90, 5],
    [100, 5],
  ]) {
    assert.equal(evaluate({ ...r, current: sum - 50 }, 1, 1).grade, grade);
  }
  assert.equal(evaluate({ ...r, current: 43.33 }, 3, 1).sum, 59.99);
  assert.equal(evaluate({ ...r, current: 43.33 }, 3, 1).pass, false);
});
test("minimum, 60/40 and custom weights predict the first achievable grade", () => {
  const base = { ...r, currentMax: 60, current: 60, minimum: 25 };
  assert.equal(evaluate(base, 8, 4).grade, 2);
  assert.deepEqual(evaluate(base, 8, 5).goals, [5, 5, 6]);
  for (const rules of [
    base,
    r,
    { ...r, currentMax: 42.25, current: 32.14, minimum: 23.45 },
  ]) {
    for (const n of [1, 3, 17, 30, 100, 500]) {
      const rows = Array.from({ length: n + 1 }, (_, i) =>
        evaluate(rules, n, i),
      );
      assert.deepEqual(
        rows[0].goals,
        [3, 4, 5].map((g) => {
          const i = rows.findIndex((row) => row.grade >= g);
          return i < 0 ? null : i;
        }),
      );
    }
  }
});
