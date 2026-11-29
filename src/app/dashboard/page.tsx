import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { requireUser } from "@/lib/auth";
import { caseQuestions, isDrill } from "@/lib/cases";
import type { Attempt, CaseDef } from "@/lib/types";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

const STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: "Not started", cls: "bg-gray-100 text-gray-600" },
  in_progress: { label: "In progress", cls: "bg-amber-100 text-amber-800" },
  video: { label: "Recommendation pending", cls: "bg-amber-100 text-amber-800" },
  completed: { label: "Completed", cls: "bg-green-100 text-green-800" },
};

export default async function Dashboard() {
  const user = await requireUser();
  const [cases, attempts] = await Promise.all([store.listCases(), store.listAttempts(user.id)]);
  const titles = new Map(cases.map((c) => [c.id, c.title]));
  const fullCases = cases.filter((c) => !isDrill(c));
  const drills = cases.filter((c) => isDrill(c));

  return (
    <div className="min-h-screen">
      <AppHeader user={user} />
      <main className="mx-auto max-w-6xl px-6 py-8">
        <h1 className="text-2xl font-semibold">Practice cases</h1>
        <p className="mt-1 text-sm text-gray-500">Each case is one sitting: about 35 minutes plus a 60-second spoken recommendation.</p>
        <CaseGrid cases={fullCases} attempts={attempts} />

        <h2 className="mt-12 text-lg font-semibold">Maths drills</h2>
        <p className="mt-1 text-sm text-gray-500">Short timed drills in the same chatbot format. No calculator, no partial credit.</p>
        <CaseGrid cases={drills} attempts={attempts} />

        <h2 className="mt-12 text-lg font-semibold">Your attempts</h2>
        {attempts.length === 0 ? (
          <p className="mt-2 text-sm text-gray-500">No attempts yet.</p>
        ) : (
          <div className="mt-3 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
            <table className="w-full text-[13.5px]">
              <thead className="bg-gray-50 text-left text-[12px] uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Case</th>
                  <th className="px-5 py-3 font-medium">Started</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {attempts.map((a) => (
                  <tr key={a.id}>
                    <td className="px-5 py-3 font-medium">{titles.get(a.caseId) ?? a.caseId}</td>
                    <td className="px-5 py-3 text-gray-500">
                      {new Date(a.startedAt ?? a.createdAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}
                    </td>
                    <td className="px-5 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-medium ${STATUS[a.status].cls}`}>{STATUS[a.status].label}</span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      {a.status === "completed" ? (
                        <Link href={`/review/${a.id}`} className="font-medium text-cr-blue hover:underline">
                          Review mode
                        </Link>
                      ) : (
                        <Link href={`/test/${a.id}`} className="font-medium text-cr-blue hover:underline">
                          Resume
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}

function CaseGrid({ cases, attempts }: { cases: CaseDef[]; attempts: Attempt[] }) {
  return (
    <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
      {cases.map((c) => {
        const open = attempts.find((a) => a.caseId === c.id && a.status !== "completed");
        const hasRec = c.questions.some((q) => q.type === "video");
        return (
          <div key={c.id} className="flex flex-col rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
            <div className="flex items-center gap-2 text-[11.5px] font-medium uppercase tracking-wide text-cr-teal">
              {c.industry}
              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10.5px] text-gray-600">{c.difficulty}</span>
            </div>
            <h2 className="mt-2 text-[16px] font-semibold leading-snug">{c.title}</h2>
            <p className="mt-2 flex-1 text-[13px] leading-relaxed text-gray-600">{c.summary}</p>
            <div className="mt-4 flex items-center justify-between text-[12px] text-gray-500">
              <span>
                {caseQuestions(c).length} questions{hasRec ? " + recommendation" : ""} · {c.durationMinutes} min
              </span>
            </div>
            <Link
              href={open ? `/test/${open.id}` : `/instructions/${c.id}`}
              className="mt-4 rounded-full bg-cr-blue py-2 text-center text-[13.5px] font-semibold text-white hover:brightness-110"
            >
              {open ? "Resume" : "Start"}
            </Link>
          </div>
        );
      })}
    </div>
  );
}
