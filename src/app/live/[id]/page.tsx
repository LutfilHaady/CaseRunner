import { notFound } from "next/navigation";
import { LiveRunner } from "@/components/live/LiveRunner";
import { requireUser } from "@/lib/auth";
import { liveCase } from "@/lib/live/cases";
import { publicView } from "@/lib/live/engine";
import type { LiveAttempt } from "@/lib/live/types";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function LiveAttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const attempt = await store.getDoc<LiveAttempt>("live", id);
  const c = attempt && attempt.userId === user.id ? liveCase(attempt.caseId) : null;
  if (!attempt || !c) notFound();
  return <LiveRunner id={id} initial={publicView(c, attempt)} />;
}
