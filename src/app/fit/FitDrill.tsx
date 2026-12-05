"use client";
import { useState } from "react";
import { SpokenAnswer } from "@/components/live/SpokenAnswer";
import type { Take } from "@/components/live/useRecorder";
import { PROBES, PROMPTS, type Story } from "@/lib/fit/types";
import { fillerCount, hasLearning, hasNumber, iWeCount } from "@/lib/live/speech";

const shuffle = <T,>(xs: T[]) => [...xs].sort(() => Math.random() - 0.5);

type Round = { prompt: (typeof PROMPTS)[number]; probes: string[] };

export function FitDrill({ stories }: { stories: Story[] }) {
  const [round, setRound] = useState<Round | null>(null);
  const [take, setTake] = useState<(Take & { url: string | null }) | null>(null);
  const [probe, setProbe] = useState(0);

  function begin() {
    const prompt = shuffle(PROMPTS)[0];
    const own = stories.filter((s) => s.tags.some((t) => t.toLowerCase() === prompt.tag)).flatMap((s) => s.probes);
    if (take?.url) URL.revokeObjectURL(take.url);
    setRound({ prompt, probes: shuffle([...new Set([...PROBES, ...own])]).slice(0, 3) });
    setTake(null);
    setProbe(0);
  }

  if (!round)
    return (
      <div className="panel">
        <p className="text-sm">A random question, a timed spoken answer, then three probes.</p>
        <button type="button" className="btn-primary mt-3" onClick={begin}>Start a drill</button>
      </div>
    );

  const matching = stories.filter((s) => s.tags.some((t) => t.toLowerCase() === round.prompt.tag));
  const t = take?.transcript ?? "";
  const iw = iWeCount(t);

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-surface-dark p-5 text-on-dark">
        <p className="text-xl">{round.prompt.ask}</p>
      </div>
      {!take ? (
        <SpokenAnswer
          key={round.prompt.tag + round.probes.join()}
          title="Answer out loud"
          limitSec={round.prompt.sec}
          startLabel={`Start the ${round.prompt.sec}-second answer`}
          onTake={(x) => setTake({ ...x, url: x.blob?.size ? URL.createObjectURL(x.blob) : null })}
        />
      ) : (
        <>
          <section className="panel">
            <h2 className="font-semibold">Probes ({Math.min(probe + 1, 3)} of 3). Answer each out loud.</h2>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              {round.probes.slice(0, probe + 1).map((p) => <li key={p}>{p}</li>)}
            </ol>
            {probe < 2 && <button type="button" className="btn-secondary mt-3" onClick={() => setProbe(probe + 1)}>Next probe</button>}
          </section>
          <section className="panel text-sm">
            <h2 className="text-base font-semibold">Self-check on your main answer</h2>
            <p className="mt-1">
              <span className="font-mono">{take.durationSec}s</span> spoken · <span className="font-mono">{take.silences.length}</span> long silences
            </p>
            {take.url && <audio controls className="mt-2 w-full" src={take.url} />}
            {t ? (
              <ul className="mt-2 space-y-1">
                <li>&ldquo;I&rdquo; <span className="font-mono">{iw.i}</span> vs &ldquo;we&rdquo; <span className="font-mono">{iw.we}</span>{iw.we > iw.i ? ": say what you did" : ""}</li>
                <li>Number in the answer: {hasNumber(t) ? "yes" : "no: add one to the result"}</li>
                <li>Learning stated: {hasLearning(t) ? "yes" : "not detected"}</li>
                <li>Filler words: <span className="font-mono">{fillerCount(t)}</span> or more</li>
                <li className="text-muted">{t}</li>
              </ul>
            ) : (
              <div className="mt-2">
                <p className="text-muted">No transcript, so check these yourself after replaying:</p>
                {["I said “I” more than “we”", "The result had a number", "I stated what I learned"].map((c) => (
                  <label key={c} className="flex min-h-10 items-center gap-2"><input type="checkbox" className="size-4" />{c}</label>
                ))}
              </div>
            )}
          </section>
          {matching.length > 0 && (
            <details className="panel text-sm">
              <summary className="min-h-10 cursor-pointer font-medium">Your stories tagged “{round.prompt.tag}”</summary>
              {matching.map((s) => (
                <div key={s.id} className="mt-2">
                  <p className="font-semibold">{s.headline}</p>
                  <p>{s.result}</p>
                </div>
              ))}
            </details>
          )}
          <button type="button" className="btn-primary" onClick={begin}>Next question</button>
        </>
      )}
    </div>
  );
}
