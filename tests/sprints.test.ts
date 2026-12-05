import { test } from "node:test";
import assert from "node:assert/strict";
import { GENERATORS, checkItem, median } from "../src/lib/sprints.ts";

test("every generator produces answers that grade as correct, across many draws", () => {
  for (const g of GENERATORS) {
    for (let i = 0; i < 500; i++) {
      const item = g.make(Math.random);
      assert.ok(Number.isFinite(item.answer) && item.answer !== 0, `${g.id}: ${item.prompt}`);
      assert.equal(checkItem(item, String(+item.answer.toFixed(4))), true, `${g.id}: ${item.prompt} = ${item.answer}`);
      assert.equal(checkItem(item, String(+(item.answer * 1.02).toFixed(6))), false, `${g.id} tolerance`);
    }
  }
});

test("zero slips are wrong", () => {
  const item = { prompt: "", setup: "", answer: 700, unit: "$", unitScale: 1 };
  assert.equal(checkItem(item, "7000"), false);
  assert.equal(checkItem(item, "$700"), true);
});

test("median", () => {
  assert.equal(median([5, 1, 3]), 3);
  assert.equal(median([4, 1, 3, 2]), 2.5);
  assert.equal(median([]), 0);
});
