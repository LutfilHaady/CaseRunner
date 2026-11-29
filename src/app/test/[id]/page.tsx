import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TestRunner } from "@/components/test/TestRunner";
import { requireUser } from "@/lib/auth";
import { store } from "@/lib/store";

export const metadata: Metadata = { title: "CaseRunner — Test in progress" };

export default async function TestPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const attempt = await store.getAttempt(id);
  if (!attempt || attempt.userId !== user.id) notFound();
  return <TestRunner attemptId={id} />;
}
