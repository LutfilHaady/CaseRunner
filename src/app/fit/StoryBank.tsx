"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PROMPTS, type Story } from "@/lib/fit/types";

const EMPTY = { id: "", headline: "", tags: "", situation: "", task: "", actions: "", result: "", learning: "", probes: "" };
type Form = typeof EMPTY;

const FIELDS: [Exclude<keyof Form, "id">, string, number][] = [
  ["headline", "Headline", 1],
  ["tags", `Tags, comma separated (${PROMPTS.map((p) => p.tag).join(", ")})`, 1],
  ["situation", "Situation", 3],
  ["task", "Task", 2],
  ["actions", "Actions (one per line, start with “I”)", 5],
  ["result", "Result (with a number)", 2],
  ["learning", "What you learned", 2],
  ["probes", "Probes you expect (one per line)", 3],
];

const split = (s: string, by: string) => s.split(by).map((x) => x.trim()).filter(Boolean);

export function StoryBank({ stories }: { stories: Story[] }) {
  const router = useRouter();
  const [form, setForm] = useState<Form>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  async function send(url: string, init: RequestInit) {
    const res = await fetch(url, init).catch(() => null);
    if (!res?.ok) {
      setError((await res?.json().catch(() => null))?.error ?? "Could not save.");
      return false;
    }
    setError(null);
    router.refresh();
    return true;
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <ul className="space-y-3">
        {stories.length === 0 && <li className="panel text-sm">No stories yet. Add four or five and tag each one.</li>}
        {stories.map((s) => (
          <li key={s.id} className="panel text-sm">
            <p className="font-semibold">{s.headline}</p>
            <div className="mt-1 flex flex-wrap gap-1">{s.tags.map((t) => <span key={t} className="pill">{t}</span>)}</div>
            <p className="mt-2 text-muted">{s.result}</p>
            <div className="mt-2 flex gap-2">
              <button type="button" className="btn-secondary" onClick={() =>
                setForm({ ...s, tags: s.tags.join(", "), actions: s.actions.join("\n"), probes: s.probes.join("\n") })}>
                Edit
              </button>
              <button type="button" className="btn-secondary" onClick={async () => {
                if (confirmId !== s.id) return setConfirmId(s.id);
                await send(`/api/stories?id=${s.id}`, { method: "DELETE" });
              }}>
                {confirmId === s.id ? "Click again to delete" : "Delete"}
              </button>
            </div>
          </li>
        ))}
      </ul>

      <form
        className="panel space-y-2"
        onSubmit={async (e) => {
          e.preventDefault();
          const body = { ...form, tags: split(form.tags, ","), actions: split(form.actions, "\n"), probes: split(form.probes, "\n") };
          if (await send("/api/stories", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })) setForm(EMPTY);
        }}
      >
        <h2 className="font-semibold">{form.id ? "Edit story" : "Add a story"}</h2>
        {FIELDS.map(([key, label, rows]) => (
          <label key={key} className="block text-sm">
            <span className="text-muted">{label}</span>
            {rows === 1 ? (
              <input className="field" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
            ) : (
              <textarea className="field" rows={rows} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
            )}
          </label>
        ))}
        {error && <p className="text-sm text-danger">{error}</p>}
        <div className="flex gap-2">
          <button type="submit" className="btn-primary" disabled={!form.headline.trim()}>Save story</button>
          {form.id && <button type="button" className="btn-secondary" onClick={() => setForm(EMPTY)}>Cancel</button>}
        </div>
      </form>
    </div>
  );
}
