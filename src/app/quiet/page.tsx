import { AppHeader } from "@/components/AppHeader";
import { requireUser } from "@/lib/auth";
import { SEED_CASES } from "@/lib/cases";
import { EXHIBITS, STRUCTURES } from "@/lib/silentDrills";
import { Drill, type DrillItem } from "./Drills";

export const dynamic = "force-dynamic";

const byId = (id: string) => SEED_CASES.find((c) => c.id === id)!;
/** The case background, without the guide's greeting and sign-off */
const background = (id: string) => byId(id).intro.split("\n\n").slice(1).join(" ").replace(/\s*Let's (get started|dive in|begin)\.?$/i, "");

export default async function QuietPage() {
  const user = await requireUser();
  const structures: DrillItem[] = STRUCTURES.map((s) => ({
    id: s.caseId,
    title: byId(s.caseId).title,
    prompt: background(s.caseId),
    ideal: s.ideal,
  }));
  const exhibits: DrillItem[] = EXHIBITS.map((e) => ({
    id: `${e.caseId}-${e.exhibitId}`,
    title: byId(e.caseId).title,
    prompt: [background(e.caseId), e.context].filter(Boolean).join(" "),
    exhibit: byId(e.caseId).exhibits.find((x) => x.id === e.exhibitId),
    ideal: [e.insight],
  }));
  return (
    <div className="min-h-screen">
      <AppHeader user={user} />
      <main className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="text-3xl">Silent drills</h1>
        <p className="mt-1 text-sm text-muted">
          No talking needed. These use online cases, so your live cases stay unseen. For a full silent case, tick Quiet mode on Live cases.
        </p>
        <h2 className="mt-6 mb-3 text-xl">Structuring</h2>
        <Drill items={structures} seconds={90} ask="Type your buckets" intro="Read the case, structure on paper for 90 seconds, type your buckets, then compare." />
        <h2 className="mt-10 mb-3 text-xl">Exhibit reading</h2>
        <Drill items={exhibits} seconds={60} ask="So what? One or two lines" intro="Read the table or chart and type the so-what within 60 seconds." />
      </main>
    </div>
  );
}
