import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { requireUser } from "@/lib/auth";
import { LIVE_CASES, liveCase } from "@/lib/live/cases";
import type { LiveAttempt } from "@/lib/live/types";
import { store } from "@/lib/store";
import { StartLive } from "./StartLive";

export const dynamic = "force-dynamic";

export default async function LivePage() {
  const user = await requireUser();
  const attempts = (await store.listDocs<LiveAttempt>("live", user.id)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <div className="min-h-screen">
      <AppHeader user={user} />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <h1 className="text-3xl">Live cases</h1>
        <p className="mt-1 text-sm text-muted">In-person practice: about 28 minutes. Pen, paper, no calculator, speak out loud.</p>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {LIVE_CASES.map((c) => (
            <article key={c.id} className="panel flex flex-col">
              <div className="flex flex-wrap gap-2">
                <span className="pill">{c.type}</span>
                <span className="pill">{c.difficulty}</span>
              </div>
              <h2 className="mt-3 text-lg">{c.title}</h2>
              <p className="flex-1 text-sm text-muted">{c.industry}</p>
              <StartLive caseId={c.id} />
              <Link href={`/interview/${c.id}?role=interviewer`} className="mt-2 flex min-h-10 items-center justify-center text-sm underline">
                Interviewer sheet (partner only)
              </Link>
            </article>
          ))}
        </div>

        <h2 className="mt-10 text-xl">Your live attempts</h2>
        {attempts.length === 0 && <p className="mt-2 text-sm text-muted">No attempts yet.</p>}
        <ul className="mt-3 space-y-2">
          {attempts.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-card px-4 py-2 text-sm">
              <span>
                {liveCase(a.caseId)?.title ?? a.caseId} ·{" "}
                {new Date(a.createdAt).toLocaleString("en-SG", { dateStyle: "medium", timeStyle: "short" })}
              </span>
              <Link href={`/live/${a.id}`} className="flex min-h-10 items-center font-semibold underline">
                {a.completedAt ? "Review" : "Resume"}
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
