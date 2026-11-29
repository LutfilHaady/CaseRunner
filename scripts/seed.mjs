// Seeds the practice cases and maths drills into Supabase. Usage: npm run seed
// Requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (read from .env.local).
import { createClient } from "@supabase/supabase-js";
import { readFileSync, readdirSync, existsSync } from "fs";
import path from "path";

if (existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first.");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });

const BASE = new Set(["id", "type", "prompt", "preamble", "exhibitIds", "expectedMinutes", "weight", "explanation", "answer"]);
const dir = path.join("src", "data", "cases");

async function check(p) {
  const { error } = await p;
  if (error) throw new Error(error.message);
}

for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
  const c = JSON.parse(readFileSync(path.join(dir, file), "utf8"));
  await check(
    db.from("cases").upsert({
      id: c.id,
      title: c.title,
      client: c.client,
      industry: c.industry,
      summary: c.summary ?? "",
      difficulty: c.difficulty ?? "Medium",
      duration_minutes: c.durationMinutes,
      kind: c.kind ?? "case",
      intro: c.intro,
      intro_exhibit_ids: c.introExhibitIds ?? [],
      updated_at: new Date().toISOString(),
    }),
  );
  await check(db.from("exhibits").delete().eq("case_id", c.id));
  await check(db.from("questions").delete().eq("case_id", c.id));
  await check(
    db.from("exhibits").insert(
      c.exhibits.map(({ id, title, kind, ...data }, i) => ({ id, case_id: c.id, position: i, title, kind, data })),
    ),
  );
  await check(
    db.from("questions").insert(
      c.questions.map((q, i) => ({
        id: q.id,
        case_id: c.id,
        position: i,
        type: q.type,
        prompt: q.prompt,
        preamble: q.preamble ?? null,
        exhibit_ids: q.exhibitIds ?? [],
        expected_minutes: q.expectedMinutes,
        weight: q.weight ?? 1,
        config: Object.fromEntries(Object.entries(q).filter(([k]) => !BASE.has(k))),
        answer: "answer" in q ? q.answer : null,
        explanation: q.explanation ?? "",
      })),
    ),
  );
  console.log(`Seeded ${c.id} (${c.questions.length} questions)`);
}
