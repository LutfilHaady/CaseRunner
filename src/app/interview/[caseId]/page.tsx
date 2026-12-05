import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LiveExhibit } from "@/components/live/LiveExhibit";
import { requireUser } from "@/lib/auth";
import { liveCase } from "@/lib/live/cases";
import { NUDGE_PENALTY, STAGE_INFO, STAGES } from "@/lib/live/types";
import { PrintButton } from "./PrintButton";

export const dynamic = "force-dynamic";

const H2 = "mt-8 border-b border-line pb-1 text-xl break-after-avoid";
const BOX = "panel mt-3 break-inside-avoid print:border print:border-line print:bg-transparent";

export default async function InterviewerSheet({
  params,
  searchParams,
}: {
  params: Promise<{ caseId: string }>;
  searchParams: Promise<{ role?: string }>;
}) {
  await requireUser();
  const { caseId } = await params;
  const c = liveCase(caseId);
  if (!c) notFound();
  // Without the role flag, treat the visitor as the candidate and show them nothing
  if ((await searchParams).role !== "interviewer") redirect("/live");
  const g = c.interviewerGuide;
  const math = c.questions.filter((q) => q.stage === "math");

  return (
    <main className="mx-auto max-w-3xl px-4 py-6 print:max-w-none print:p-0 print:text-[11pt]">
      <header className="rounded-xl bg-surface-dark p-5 text-on-dark print:rounded-none print:border-b print:border-line print:bg-transparent print:p-0 print:pb-3 print:text-ink">
        <div className="text-xs uppercase tracking-wide opacity-70">Interviewer sheet · do not show the candidate</div>
        <h1 className="mt-1 text-3xl">{c.title}</h1>
        <p className="text-sm opacity-80">{c.industry} · {c.type} · {c.targetMinutes} minutes</p>
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <PrintButton />
          <Link href="/live" className="text-sm underline print:hidden">Back</Link>
        </div>
      </header>

      <h2 className={H2}>How to run it</h2>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
        <li>Read the prompt aloud, once. Answer clarifying questions only from the list below; otherwise say &ldquo;we don&rsquo;t have that&rdquo;.</li>
        <li>Give the candidate 60 to 90 seconds to structure on paper, then ask them to walk you through it.</li>
        <li>Volunteer nothing. Hand over an exhibit only when they ask for that kind of data.</li>
        <li>Once an exhibit is out, ask its maths question if they have not got there themselves. Push back once or twice.</li>
        <li>Ask the brainstorm (2 minutes), then say &ldquo;The CEO walks in. What is your recommendation?&rdquo; and cut them off at {c.synthesis.timerSec} seconds.</li>
        <li>Score the rubric before giving feedback. Each nudge you give costs {NUDGE_PENALTY} points.</li>
      </ol>
      <p className="mt-2 text-sm">Timing: {STAGES.slice(0, -1).map((s) => `${STAGE_INFO[s].label} ${Math.round(STAGE_INFO[s].targetSec / 30) / 2}m`).join(" · ")}</p>

      <h2 className={H2}>1. Prompt (read aloud)</h2>
      <p className={BOX}>{c.prompt}</p>

      <h2 className={H2}>2. Clarifying facts (only if asked)</h2>
      <ul className="mt-2 space-y-2 text-sm">
        {c.clarifications.map((x) => (
          <li key={x.answer}><strong>If they ask about {x.triggers.slice(0, 3).join(" / ")}:</strong> {x.answer}</li>
        ))}
      </ul>

      <h2 className={H2}>3. Ideal structure</h2>
      <ul className="mt-2 list-disc pl-5 text-sm">{g.idealStructure.map((s) => <li key={s}>{s}</li>)}</ul>
      <p className="mt-2 text-sm"><strong>Good hypothesis:</strong> {g.hypothesisHint}</p>

      <h2 className={H2}>4. Exhibits and maths</h2>
      {c.exhibits.map((e) => (
        <section key={e.id} className="mt-5 break-inside-avoid">
          <p className="text-sm"><strong>Hand over when they ask about:</strong> {e.unlockTriggers.join(", ")}</p>
          <div className="mt-2"><LiveExhibit ex={e} /></div>
          <p className="mt-1 text-sm"><strong>Listen for:</strong> {e.expectedInsight}</p>
          {math.filter((q) => q.afterExhibit === e.id).map((q) => (
            <div key={q.id} className={BOX}>
              <p className="text-sm font-semibold">Ask: {q.ask}</p>
              <p className="font-mono text-sm">Answer: {q.answer} {q.unit}</p>
              <ol className="list-decimal pl-5 text-sm">{q.solutionSteps.map((s) => <li key={s}>{s}</li>)}</ol>
              {q.soWhat && <p className="text-sm">So what: {q.soWhat}</p>}
            </div>
          ))}
        </section>
      ))}

      <h2 className={H2}>5. Pushbacks and nudges</h2>
      <p className="mt-2 text-sm font-semibold">Push back with:</p>
      <ul className="list-disc pl-5 text-sm">{g.pushbacks.map((s) => <li key={s}>{s}</li>)}</ul>
      <p className="mt-2 text-sm font-semibold">Nudge only if stuck, in this order:</p>
      <ol className="list-decimal pl-5 text-sm">{g.nudges.map((s) => <li key={s}>☐ {s}</li>)}</ol>

      <h2 className={H2}>6. Brainstorm</h2>
      {c.questions.filter((q) => q.stage === "brainstorm").map((q) => (
        <div key={q.id} className={BOX}>
          <p className="text-sm font-semibold">{q.ask}</p>
          <ul className="list-disc pl-5 text-sm">{q.idealBuckets?.map((b) => <li key={b}>{b}</li>)}</ul>
        </div>
      ))}

      <h2 className={H2}>7. Synthesis</h2>
      <p className="mt-2 text-sm">{c.synthesis.modelAnswer}</p>
      <ul className="mt-2 text-sm">{c.synthesis.mustInclude.map((m) => <li key={m}>☐ {m}</li>)}</ul>

      <h2 className={`${H2} print:break-before-page`}>Scoring (circle one per line)</h2>
      {c.rubric.map((r) => (
        <fieldset key={r.dim} className={BOX}>
          <legend className="float-left w-full font-semibold">{r.dim}</legend>
          <p className="clear-both text-xs text-muted">{Object.entries(r.anchors).map(([k, v]) => `${k}: ${v}`).join(" · ")}</p>
          <div className="mt-2 flex gap-4">
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className="flex min-h-10 items-center gap-1 font-mono"><input type="radio" name={r.dim} className="size-4" />{n}</label>
            ))}
          </div>
          <div className="mt-2 h-8 border-b border-line" aria-label="Comment line" />
        </fieldset>
      ))}
    </main>
  );
}
