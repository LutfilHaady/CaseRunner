"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function TranscriptEditor({ attemptId, initial, llm }: { attemptId: string; initial: string; llm: boolean }) {
  const router = useRouter();
  const [text, setText] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const save = async () => {
    setSaving(true);
    setMsg(null);
    const res = await fetch(`/api/attempts/${attemptId}/final/transcript`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transcript: text }),
    });
    setSaving(false);
    if (!res.ok) setMsg((await res.json()).error ?? "Save failed");
    else {
      setMsg(llm ? "Saved — generating feedback…" : "Saved");
      router.refresh();
    }
  };
  return (
    <div>
      <div className="mb-1 text-[11.5px] font-semibold uppercase tracking-wide text-gray-500">What you said (your notes)</div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={6}
        placeholder="No notes were written. Type what you said to compare it with the model answer."
        className="w-full rounded-xl border border-gray-200 p-3 text-[13px] outline-none focus:border-cr-blue"
      />
      <div className="mt-1 flex items-center gap-3">
        <button
          onClick={save}
          disabled={saving || text === initial}
          className="rounded-full bg-cr-blue px-4 py-1.5 text-[12.5px] font-semibold text-white disabled:opacity-40"
          type="button"
        >
          {saving ? "Saving…" : "Save notes"}
        </button>
        {msg && <span className="text-[12px] text-gray-500">{msg}</span>}
      </div>
    </div>
  );
}
