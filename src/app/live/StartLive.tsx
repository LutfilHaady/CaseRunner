"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Pacing } from "@/lib/live/types";

export function StartLive({ caseId }: { caseId: string }) {
  const router = useRouter();
  const [pacing, setPacing] = useState<Pacing>("candidate");
  const [quiet, setQuiet] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <div className="mt-4 space-y-2">
      <select className="field" aria-label="Pacing" value={pacing} onChange={(e) => setPacing(e.target.value as Pacing)}>
        <option value="candidate">Candidate-led (you drive)</option>
        <option value="directive">Directive (questions in order)</option>
      </select>
      <label className="flex min-h-10 items-center gap-2 text-sm">
        <input type="checkbox" className="size-4" checked={quiet} onChange={(e) => setQuiet(e.target.checked)} />
        Quiet mode (type instead of speaking)
      </label>
      <button
        type="button"
        className="btn-primary w-full"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          const res = await fetch("/api/live", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ caseId, pacing, quiet }) }).catch(() => null);
          if (res?.ok) router.push(`/live/${(await res.json()).id}`);
          else {
            setBusy(false);
            setFailed(true);
          }
        }}
      >
        {busy ? "Starting…" : "Start (clock begins now)"}
      </button>
      {failed && <p className="text-sm text-danger">Could not start the case.</p>}
    </div>
  );
}
