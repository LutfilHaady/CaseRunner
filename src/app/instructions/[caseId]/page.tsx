import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { requireUser } from "@/lib/auth";
import { caseQuestions, isDrill, videoQuestion } from "@/lib/cases";
import { store } from "@/lib/store";
import type { VideoQuestion } from "@/lib/types";
import { StartButton } from "./StartButton";

export default async function Instructions({ params }: { params: Promise<{ caseId: string }> }) {
  const user = await requireUser();
  const { caseId } = await params;
  const c = await store.getCase(caseId);
  if (!c) notFound();
  const v = videoQuestion(c) as VideoQuestion | undefined;

  const rules = [
    isDrill(c)
      ? ["Format", `A timed case-maths drill, presented by the chatbot as ${caseQuestions(c).length} sequential questions.`]
      : ["Format", `One business case for ${c.client}, presented by a chatbot as ${caseQuestions(c).length} sequential questions.`],
    ["Duration", `${c.durationMinutes} minutes${isDrill(c) ? "" : " for the written case"}, shown as “Time Left” in the top bar.`],
    ...(v
      ? [["Final recommendation", `At the end: ~${Math.round(v.prepSeconds / 60)} minutes to prepare, then one ${v.recordSeconds}-second window to give your recommendation out loud, then a short written note of what you said. One attempt only.`]]
      : []),
    ["No going back", "Every submission is final. Earlier questions stay visible but read-only."],
    ["Timer", "The timer runs on the server. Refreshing or closing the tab does not pause it — reopen the link to resume."],
    isDrill(c)
      ? ["Question types", "Mostly numeric fill-in, with some multiple choice. Answers within 0.5% (or the stated tolerance) count as correct; no partial credit."]
      : ["Question types", "Multiple choice, multiple select, ranking (drag and drop), select-and-rank, numeric fill-in and short written answers."],
    ["Tools", "No calculator: scratch paper only, matching the BCG SEA rules. Copy/paste is disabled in the chat; tab switches are recorded and shown in review."],
    ["Device", "Use a desktop or laptop. No webcam or microphone needed. Mobile devices are not supported."],
  ];

  return (
    <div className="min-h-screen">
      <AppHeader user={user} />
      <main className="mx-auto max-w-3xl px-6 py-10">
        <div className="text-[12px] font-medium uppercase tracking-wide text-cr-teal">Instructions</div>
        <h1 className="mt-1 text-2xl font-semibold">{c.title}</h1>
        <div className="mt-6 divide-y divide-gray-100 rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
          {rules.map(([k, val]) => (
            <div key={k} className="grid grid-cols-[150px_1fr] gap-4 px-6 py-4 text-[14px]">
              <div className="font-semibold">{k}</div>
              <div className="text-gray-600">{val}</div>
            </div>
          ))}
        </div>
        <div className="mt-6 rounded-xl bg-amber-50 px-5 py-4 text-[13.5px] text-amber-900 ring-1 ring-amber-200">
          As in the real format, no score is shown at the end. Open <b>Review mode</b> from your dashboard afterwards to see scores and worked
          solutions.
        </div>
        <div className="mt-8 flex justify-end gap-3">
          <Link href="/dashboard" className="rounded-full px-5 py-2.5 text-[14px] font-medium text-gray-600 hover:bg-gray-100">
            Cancel
          </Link>
          <StartButton caseId={c.id} />
        </div>
      </main>
    </div>
  );
}
