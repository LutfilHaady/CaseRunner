import { test } from "node:test";
import assert from "node:assert/strict";
import { matchesTrigger } from "../src/lib/live/match.ts";
import { fillerCount, iWeCount, hasNumber, hasLearning } from "../src/lib/live/speech.ts";

test("trigger needs every word, allows plurals", () => {
  assert.ok(matchesTrigger("What are the costs per bottle?", "cost"));
  assert.ok(matchesTrigger("can I see unit sales by model", "sales model"));
  assert.ok(!matchesTrigger("can I see unit sales", "sales model"));
  assert.ok(!matchesTrigger("any data please", "cost"));
});

test("trigger does not match inside another word", () => {
  assert.ok(!matchesTrigger("accost the manager", "cost"));
  assert.ok(!matchesTrigger("the airline", "line"));
});

test("short trigger words must match exactly", () => {
  assert.ok(matchesTrigger("what is the f&b spend", "f&b"));
  assert.ok(!matchesTrigger("aimless", "ai"));
});

test("speech counts", () => {
  assert.equal(fillerCount("Um, so basically we, you know, uh did it"), 4);
  assert.deepEqual(iWeCount("I led it. We shipped. I'm proud of our work, my part"), { i: 3, we: 2 });
  assert.ok(hasNumber("cut time by 30%"));
  assert.ok(hasNumber("it doubled sign-ups"));
  assert.ok(!hasNumber("it went well"));
  assert.ok(hasLearning("What I learned was to ask early"));
  assert.ok(!hasLearning("then we finished"));
});
