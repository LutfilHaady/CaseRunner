import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { ExhibitCard } from "@/components/exhibits/ExhibitView";
import { HttpError, loadAttempt, reconcile } from "@/lib/attempts";
import { requireUser } from "@/lib/auth";
import { formatCorrect, formatResponse, mins } from "@/lib/format";
import { buildReview } from "@/lib/review";
import type { ProctorEventType } from "@/lib/types";
import { TranscriptEditor } from "./TranscriptEditor";

export const dynamic = "force-dynamic";

const TYPE_LABEL: Record<string, string> = {
  mcq: "Multiple choice",
  multi: "Multiple select",
  rank: "Ranking",
  select_rank: "Select & rank",
  numeric: "Numeric",
  text: "Short answer",
};

const FLAG_TEXT: Record<ProctorEventType, (n: number) => string> = {
  tab_hidden: (n) => `You switched tabs or minimised the window ${n} time${n === 1 ? "" : "s"}`,
  window_blur: (n) => `The test window lost focus ${n} time${n === 1 ? "" : "s"}`,
  copy: (n) => `Copy was attempted ${n} time${n === 1 ? "" : "s"}`,
  cut: (n) => `Cut was attempted ${n} time${n === 1 ? "" : "s"}`,
  paste: (n) => `Paste was attempted ${n} time${n === 1 ? "" : "s"}`,
  context_menu: (n) => `Right-click menu was opened ${n} time${n === 1 ? "" : "s"}`,
};

export default async function Review({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  let loaded;
  try {
    loaded = await loadAttempt(id, user);
  } catch (e) {
    if (e instanceof HttpError) notFound();
    throw e;
  }
  const attempt = await reconcile(loaded.attempt, loaded.c);
  if (attempt.status !== "completed") redirect(`/test/${id}`);
  const r = await buildReview(attempt, loaded.c);
  const exhibitsById = new Map(r.c.exhibits.map((e) => [e.id, e]));

  const flagCounts = new Map<ProctorEventType, number>();
  r.events.forEach((e) => flagCounts.set(e.type, (flagCounts.get(e.type) ?? 0) + 1));
  const caseTime = attempt.startedAt && attempt.caseEndedAt ? (new Date(attempt.caseEndedAt).getTime() - new Date(attempt.startedAt).getTime()) / 1000 : 0;
  const correctCount = r.rows.filter((x) => x.answer?.correct).length;

  return (
    <div className="min-h-screen">
      <AppHeader user={user} />
      <main className="mx-auto max-w-5xl px-6 py-8">
        <Link href="/dashboard" className="text-[13px] text-cr-blue hover:underline">
          ← Dashboard
        </Link>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-[12px] font-medium uppercase tracking-wide text-cr-teal">Review mode</div>
            <h1 className="mt-1 text-2xl font-semibold">{r.c.title}</h1>
            <p className="mt-1 text-[13px] text-gray-500">
              {attempt.startedAt && new Date(attempt.startedAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })} · Case time{" "}
              {mins(caseTime)} of {r.c.durationMinutes}m ·{" "}
              {attempt.endReason === "timeout" ? "Ran out of time" : attempt.endReason === "submitted" ? "Submitted early" : "Finished"}
            </p>
          </div>
          <div className="flex gap-3">
            <Stat label="Weighted score" value={`${r.totalScore}%`} big />
            <Stat label="Fully correct" value={`${correctCount}/${r.rows.length}`} />
          </div>
        </div>

        <section className="mt-6 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
          <h2 className="font-semibold">Proctoring flags</h2>
          {flagCounts.size === 0 ? (
            <p className="mt-1 text-[13.5px] text-green-700">No flags — you stayed on the test window and didn&apos;t use the clipboard.</p>
          ) : (
            <ul className="mt-2 space-y-1 text-[13.5px] text-amber-800">
              {[...flagCounts].map(([t, n]) => (
                <li key={t}>⚠ {FLAG_TEXT[t](n)}</li>
              ))}
            </ul>
          )}
        </section>

        <section className="mt-6 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
          <h2 className="font-semibold">Time per question vs expected</h2>
          <div className="mt-3 space-y-2">
            {r.rows.map((row, i) => {
              const spent = row.answer?.timeSpentSec ?? 0;
              const exp = row.question.expectedMinutes * 60;
              const max = Math.max(...r.rows.map((x) => Math.max(x.answer?.timeSpentSec ?? 0, x.question.expectedMinutes * 60)), 1);
              return (
                <div key={row.question.id} className="grid grid-cols-[40px_1fr_120px] items-center gap-3 text-[12.5px]">
                  <span className="font-semibold text-gray-500">Q{i + 1}</span>
                  <div className="relative h-4 rounded bg-gray-100">
                    <div
                      className={`absolute inset-y-0 left-0 rounded ${spent > exp * 1.25 ? "bg-amber-400" : "bg-cr-teal"}`}
                      style={{ width: `${(spent / max) * 100}%` }}
                    />
                    <div className="absolute inset-y-[-3px] w-0.5 bg-gray-700" style={{ left: `${(exp / max) * 100}%` }} title="Expected" />
                  </div>
                  <span className="tabular-nums text-gray-600">
                    {mins(spent)} / {mins(exp)}
                  </span>
                </div>
              );
            })}
            <p className="pt-1 text-[11.5px] text-gray-400">Bar = time you spent · dark line = expected time. Amber = more than 25% over budget.</p>
          </div>
        </section>

        <div className="mt-6 space-y-4">
          {r.rows.map((row, i) => {
            const q = row.question;
            const a = row.answer;
            const score = a?.score ?? 0;
            const tone = a?.correct ? "bg-green-100 text-green-800" : score > 0 ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-800";
            return (
              <section key={q.id} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-[12px] text-gray-500">
                      Question {i + 1} · {TYPE_LABEL[q.type]} · weight {row.weight}
                    </div>
                    {q.preamble && <p className="mt-2 text-[13px] italic text-gray-500">{q.preamble}</p>}
                    <p className="mt-1 whitespace-pre-line text-[14.5px] font-medium">{q.prompt}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-3 py-1 text-[12.5px] font-semibold ${tone}`}>
                    {Math.round(score * row.weight * 100) / 100} / {row.weight}
                  </span>
                </div>
                {(q.exhibitIds ?? []).length > 0 && (
                  <details className="mt-3">
                    <summary className="cursor-pointer text-[12.5px] text-cr-blue">Show exhibit</summary>
                    <div className="mt-2 space-y-3">
                      {(q.exhibitIds ?? []).map((id) => exhibitsById.get(id)).map((ex) => ex && <ExhibitCard key={ex.id} exhibit={ex} />)}
                    </div>
                  </details>
                )}
                <div className="mt-4 grid grid-cols-2 gap-4 text-[13.5px]">
                  <div className="rounded-xl bg-gray-50 p-3">
                    <div className="mb-1 text-[11.5px] font-semibold uppercase tracking-wide text-gray-500">Your answer</div>
                    <div className="whitespace-pre-line">{a ? formatResponse(q, a.response) : "(not answered)"}</div>
                  </div>
                  <div className="rounded-xl bg-green-50 p-3">
                    <div className="mb-1 text-[11.5px] font-semibold uppercase tracking-wide text-green-700">
                      {q.type === "text" ? "Model answer" : "Correct answer"}
                    </div>
                    <div className="whitespace-pre-line">{formatCorrect(q)}</div>
                  </div>
                </div>
                {a?.feedback && (
                  <p className="mt-3 text-[13px] text-gray-600">
                    <span className="font-medium">{a.feedback.source === "llm" ? "AI feedback: " : "Feedback: "}</span>
                    {a.feedback.summary}
                  </p>
                )}
                <div className="mt-3 rounded-xl border border-gray-100 p-3 text-[13px] leading-relaxed text-gray-700">
                  <span className="font-semibold">Worked solution: </span>
                  {q.explanation}
                </div>
                <div className="mt-2 text-[12px] text-gray-400">
                  Time spent {mins(a?.timeSpentSec ?? 0)} · expected {mins(q.expectedMinutes * 60)}
                </div>
              </section>
            );
          })}
        </div>

        {r.videoQuestion && (
          <section className="mt-6 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
            <div className="text-[12px] text-gray-500">Question {r.rows.length + 1} · Final spoken recommendation (not included in the score)</div>
            <p className="mt-1 text-[14.5px] font-medium">{r.videoQuestion.prompt}</p>
            {r.video ? (
              <div className="mt-4">
                <p className="mb-3 text-[12px] text-gray-400">
                  You spoke for {mins(r.video.durationSec)} of {r.videoQuestion.recordSeconds}s
                </p>
                <div className="space-y-3">
                  <TranscriptEditor attemptId={attempt.id} initial={r.video.transcript ?? ""} llm={r.llmEnabled} />
                  {r.video.feedback ? (
                    <div className="rounded-xl bg-blue-50 p-3 text-[13px]">
                      <div className="font-semibold">AI feedback on structure · {Math.round(r.video.feedback.score * 100)}%</div>
                      <p className="mt-1 text-gray-700">{r.video.feedback.overall}</p>
                      <ul className="mt-2 space-y-1">
                        {(
                          [
                            ["Answer first", r.video.feedback.answerFirst],
                            ["2–3 supporting points with numbers", r.video.feedback.supportingPoints],
                            ["Risk + next step", r.video.feedback.riskAndNextStep],
                          ] as const
                        ).map(([k, v]) => (
                          <li key={k}>
                            {v.ok ? "✅" : "⚠️"} <b>{k}:</b> {v.note}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <p className="text-[12.5px] text-gray-500">
                      {r.llmEnabled
                        ? "Add or edit your notes above and save to get AI feedback on your structure."
                        : "AI feedback is off (set LLM_GRADING_ENABLED=true and ANTHROPIC_API_KEY). Self-check against the structure below."}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <p className="mt-3 text-[13.5px] text-amber-800">No recommendation was submitted for this attempt.</p>
            )}
            <div className="mt-4 rounded-xl bg-green-50 p-3 text-[13.5px]">
              <div className="mb-1 text-[11.5px] font-semibold uppercase tracking-wide text-green-700">Model answer</div>
              {r.videoQuestion.modelAnswer}
            </div>
            <p className="mt-3 text-[12.5px] text-gray-500">
              Structure checklist: answer first → 2–3 supporting points with numbers → key risk → concrete next step.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}

function Stat({ label, value, big }: { label: string; value: string; big?: boolean }) {
  return (
    <div className="rounded-2xl bg-white px-5 py-3 text-right shadow-sm ring-1 ring-black/5">
      <div className="text-[11.5px] uppercase tracking-wide text-gray-500">{label}</div>
      <div className={`${big ? "text-3xl text-cr-teal" : "text-2xl"} font-semibold tabular-nums`}>{value}</div>
    </div>
  );
}
