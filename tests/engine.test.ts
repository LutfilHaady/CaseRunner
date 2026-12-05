import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { applyAction, newLiveAttempt, publicView } from "../src/lib/live/engine.ts";
import type { LiveAttempt, LiveCase, Pacing } from "../src/lib/live/types.ts";

const dir = new URL("../src/data/cases/live/", import.meta.url);
const cases: LiveCase[] = readdirSync(dir).map((f) => JSON.parse(readFileSync(new URL(f, dir), "utf8")));
const c = cases.find((x) => x.id === "live-kopico")!;

const at = (stage: LiveAttempt["stage"], pacing: Pacing = "candidate") => ({
  ...newLiveAttempt("a", "u", c.id, pacing),
  stage,
});

test("every case is internally consistent", () => {
  assert.equal(cases.length, 5);
  for (const k of cases) {
    const ids = new Set(k.exhibits.map((e) => e.id));
    for (const q of k.questions) {
      if (q.afterExhibit) assert.ok(ids.has(q.afterExhibit), `${k.id} ${q.id}`);
      if (q.stage === "math") assert.equal(typeof q.answer, "number");
    }
    for (const e of k.exhibits) assert.ok(e.unlockTriggers.length && e.table, `${k.id} ${e.id}`);
  }
});

test("nothing is revealed until asked", () => {
  const v = publicView(c, at("analysis"));
  assert.equal(v.exhibits.length, 0);
  assert.equal(v.questions.length, 0);
  const s = JSON.stringify(v);
  for (const secret of ["solutionSteps", "modelAnswer", "unlockTriggers", "idealStructure", "$0.90"]) assert.ok(!s.includes(secret), secret);
});

test("a matching data request unlocks the exhibit and its question", () => {
  const a = at("analysis");
  assert.equal(applyAction(c, a, { type: "request", text: "give me everything" }).ok, true);
  assert.equal(publicView(c, a).exhibits.length, 0);
  applyAction(c, a, { type: "request", text: "What are the price and cost per bottle?" });
  const v = publicView(c, a);
  assert.deepEqual(v.exhibits.map((e) => e.id), ["ex2"]);
  assert.deepEqual(v.questions.map((q) => q.id), ["q1"]);
});

test("answers are graded at 0.5% and are final", () => {
  const a = at("analysis");
  assert.equal(applyAction(c, a, { type: "answer", questionId: "q1", raw: "0.9" }).ok, false, "question not asked yet");
  applyAction(c, a, { type: "request", text: "unit economics" });
  assert.equal(applyAction(c, a, { type: "answer", questionId: "q1", raw: "$0.90" }).ok, true);
  assert.equal(a.answers.q1.correct, true);
  assert.equal(applyAction(c, a, { type: "answer", questionId: "q1", raw: "1" }).ok, false);
  assert.ok(!("correct" in publicView(c, a).answers.q1), "verdict hidden until done");
});

test("directive mode asks questions in order and hands over the exhibit", () => {
  const a = at("analysis", "directive");
  const v = publicView(c, a);
  assert.deepEqual(v.questions.map((q) => q.id), ["q1"]);
  assert.deepEqual(v.exhibits.map((e) => e.id), ["ex2"]);
  assert.equal(applyAction(c, a, { type: "answer", questionId: "q2", raw: "1" }).ok, false);
  applyAction(c, a, { type: "answer", questionId: "q1", raw: "0.9" });
  assert.deepEqual(publicView(c, a).questions.map((q) => q.id), ["q1", "q2"]);
});

test("stages move forward only, with a minimum paper time", () => {
  const a = at("prompt");
  applyAction(c, a, { type: "next", from: "prompt" });
  assert.equal(a.stage, "clarify");
  assert.equal(applyAction(c, a, { type: "next", from: "prompt" }).ok, false, "stale double click");
  applyAction(c, a, { type: "next", from: "clarify" });
  assert.equal(applyAction(c, a, { type: "next", from: "structure_paper" }).ok, false, "too soon");
  const later = Date.now() + 61_000;
  assert.equal(applyAction(c, a, { type: "next", from: "structure_paper" }, later).ok, true);
});

test("nudges are logged and run out", () => {
  const a = at("analysis");
  for (let i = 0; i < c.interviewerGuide.nudges.length; i++) assert.equal(applyAction(c, a, { type: "nudge" }).ok, true);
  assert.equal(applyAction(c, a, { type: "nudge" }).ok, false);
  assert.equal(a.nudges.length, c.interviewerGuide.nudges.length);
});

test("finishing reveals the debrief and clamps self-scores", () => {
  const a = at("synthesis");
  applyAction(c, a, { type: "next", from: "synthesis" });
  assert.equal(a.stage, "done");
  assert.ok(a.completedAt);
  applyAction(c, a, { type: "score", dim: "Structure", value: 9, who: "self" });
  assert.equal(a.selfScores.Structure, 5);
  assert.equal(applyAction(c, a, { type: "score", dim: "Nope", value: 3, who: "self" }).ok, false);
});

test("quiet mode takes typed answers once, capping the recommendation at 150 words", () => {
  const spoken = at("synthesis");
  assert.equal(applyAction(c, spoken, { type: "typed", key: "synthesis", text: "no" }).ok, false, "only in quiet mode");
  const a = { ...at("synthesis"), quiet: true };
  assert.equal(applyAction(c, a, { type: "typed", key: "nope", text: "x" }).ok, false);
  assert.equal(applyAction(c, a, { type: "typed", key: "synthesis", text: "word ".repeat(200) }).ok, true);
  assert.equal(a.typed!.synthesis.split(" ").length, 150);
  assert.equal(applyAction(c, a, { type: "typed", key: "synthesis", text: "again" }).ok, false);
  assert.equal(applyAction(c, a, { type: "typed", key: "structure", text: "- price\n- cost" }).ok, true);
  assert.equal(a.typed!.structure, "- price\n- cost", "line breaks survive");
});
