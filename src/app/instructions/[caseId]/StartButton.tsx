"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function StartButton({ caseId }: { caseId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const start = async () => {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/attempts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ caseId }),
    });
    const body = await res.json();
    if (!res.ok) {
      setError(body.error ?? "Could not start");
      setBusy(false);
      return;
    }
    router.push(`/test/${body.id}`);
  };
  return (
    <div className="flex items-center gap-3">
      {error && <span className="text-[13px] text-danger">{error}</span>}
      <button
        onClick={start}
        disabled={busy}
        className="rounded-lg bg-primary px-6 py-2.5 text-[14px] font-semibold text-on-dark hover:bg-primary-active disabled:opacity-50"
        type="button"
      >
        {busy ? "Opening…" : "Enter the test"}
      </button>
    </div>
  );
}
