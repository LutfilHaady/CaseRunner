import { randomUUID } from "crypto";
import { route } from "@/lib/api";
import { HttpError } from "@/lib/attempts";
import type { Story } from "@/lib/fit/types";
import { store } from "@/lib/store";

const text = (v: unknown) => String(v ?? "").trim().slice(0, 3000);
const lines = (v: unknown) => (Array.isArray(v) ? v.map(text).filter(Boolean).slice(0, 20) : []);

async function owned(id: string, userId: string) {
  const s = await store.getDoc<Story>("story", id);
  if (s && s.userId !== userId) throw new HttpError(404, "Story not found");
  return s;
}

/** Create, or update when an id is given. */
export const POST = route(async (req, user) => {
  const b = (await req.json()) as Partial<Story>;
  if (b.id && !(await owned(b.id, user.id))) throw new HttpError(404, "Story not found");
  const story: Story = {
    id: b.id || randomUUID(),
    userId: user.id,
    headline: text(b.headline),
    tags: lines(b.tags),
    situation: text(b.situation),
    task: text(b.task),
    actions: lines(b.actions),
    result: text(b.result),
    learning: text(b.learning),
    probes: lines(b.probes),
  };
  if (!story.headline) throw new HttpError(400, "A headline is required");
  await store.putDoc("story", story);
  return story;
});

export const DELETE = route(async (req, user) => {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!(await owned(id, user.id))) throw new HttpError(404, "Story not found");
  await store.deleteDoc("story", id);
});
