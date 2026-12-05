"use client";
import { useEffect, useRef, useState } from "react";
import { wordCount } from "@/lib/grading";
import { mmss, useNow } from "./clock";

/** Quiet-mode stand-in for a spoken answer. With a time limit, submits whatever is typed when it runs out. */
export function TypedAnswer({
  title,
  limitSec,
  wordLimit,
  done,
  onSubmit,
}: {
  title: string;
  limitSec?: number;
  wordLimit?: number;
  done: string | undefined;
  onSubmit: (text: string) => Promise<boolean>;
}) {
  const [text, setText] = useState("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const now = useNow();
  const sent = useRef(false);
  const left = limitSec && startedAt ? limitSec - (now - startedAt) / 1000 : null;
  const words = wordCount(text);

  async function submit() {
    if (sent.current) return;
    sent.current = true;
    if (!(await onSubmit(text))) sent.current = false;
  }

  const submitRef = useRef(submit);
  useEffect(() => {
    submitRef.current = submit;
  });
  const expired = left !== null && left <= 0;
  useEffect(() => {
    if (expired) void submitRef.current();
  }, [expired]);

  if (done !== undefined)
    return (
      <div className="panel text-sm">
        <div className="font-semibold">{title}</div>
        <p className="mt-2 whitespace-pre-line">{done || "Nothing typed."}</p>
      </div>
    );

  return (
    <div className="panel">
      <div className="font-semibold">{title}</div>
      {limitSec && !startedAt ? (
        <button type="button" className="btn-primary mt-3" onClick={() => setStartedAt(Date.now())}>
          Start the {mmss(limitSec)} timer
        </button>
      ) : (
        <>
          {left !== null && (
            <div className="mt-3 inline-block rounded-lg bg-primary px-3 py-1 font-mono text-xl text-on-dark" role="timer">
              {mmss(Math.ceil(left))}
            </div>
          )}
          <textarea className="field mt-3 min-h-36" aria-label={title} value={text} readOnly={expired} onChange={(e) => setText(e.target.value)} autoFocus />
          <div className="mt-2 flex items-center justify-between gap-3">
            <span className={`text-sm ${wordLimit && words > wordLimit ? "text-danger" : "text-muted"}`}>
              {words}
              {wordLimit ? ` / ${wordLimit}` : ""} words
            </span>
            <button type="button" className="btn-secondary" disabled={!text.trim() || (!expired && !!wordLimit && words > wordLimit)} onClick={submit}>
              {expired ? "Retry submit" : "Submit"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
