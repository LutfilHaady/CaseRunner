"use client";
import { useEffect, useRef, useState } from "react";
import { mmss, useNow } from "./clock";
import { useRecorder, type Take } from "./useRecorder";

/** One spoken answer with an optional hard time limit. Calls onTake once recording stops. */
export function SpokenAnswer({
  title,
  limitSec,
  onTake,
  startLabel = "Start recording",
}: {
  title: string;
  limitSec?: number;
  onTake: (take: Take) => void | Promise<void>;
  startLabel?: string;
}) {
  const { recording, transcript, error, start, stop } = useRecorder();
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [useTranscript, setUseTranscript] = useState(true);
  const [saving, setSaving] = useState(false);
  const stopping = useRef(false);
  const now = useNow();
  const elapsed = startedAt ? (now - startedAt) / 1000 : 0;

  async function finish() {
    if (stopping.current) return;
    stopping.current = true;
    setSaving(true);
    const take = await stop();
    if (take) await onTake(take);
    setStartedAt(null);
    setSaving(false);
    stopping.current = false;
  }

  const finishRef = useRef(finish);
  useEffect(() => {
    finishRef.current = finish;
  });
  const expired = recording && limitSec !== undefined && elapsed >= limitSec;
  useEffect(() => {
    if (expired) void finishRef.current();
  }, [expired]);

  return (
    <div className="panel">
      <div className="font-semibold">{title}</div>
      {!recording ? (
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <button
            type="button"
            className="btn-primary"
            disabled={saving}
            onClick={async () => {
              await start(useTranscript);
              setStartedAt(Date.now());
            }}
          >
            {saving ? "Saving…" : startLabel}
          </button>
          {limitSec && <span className="text-sm text-muted">Hard limit {mmss(limitSec)}</span>}
          <label className="flex min-h-10 items-center gap-2 text-sm text-muted">
            <input type="checkbox" checked={useTranscript} onChange={(e) => setUseTranscript(e.target.checked)} />
            Live transcript (Chrome/Edge; sends audio to the browser vendor)
          </label>
        </div>
      ) : (
        <div className="mt-3">
          <div className="flex flex-wrap items-center gap-4">
            <span className="rounded-lg bg-primary px-3 py-1 font-mono text-2xl text-on-dark" role="timer">
              {mmss(limitSec ? Math.ceil(limitSec - elapsed) : elapsed)}
            </span>
            <span className="text-sm text-muted">{error ? "Timing only" : "Recording"}</span>
            <button type="button" className="btn-secondary" onClick={finish}>
              Stop and save
            </button>
          </div>
          {transcript && <p className="mt-3 text-sm text-muted">{transcript}</p>}
        </div>
      )}
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}
