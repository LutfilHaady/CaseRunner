"use client";
import { useEffect, useLayoutEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";

const STEPS = [
  { target: "timer", title: "Time left", body: "Your remaining time for the case. It keeps running even if you refresh or close the tab." },
  { target: "progress", title: "Progress", body: "Shows how far through the case you are, weighted by the expected time of each question." },
  { target: "sidebar", title: "Exhibits", body: "Every exhibit shared in the chat is added here — click a thumbnail to enlarge it." },
  { target: "input", title: "Answer box", body: "Type numeric and written answers here and press Enter or the arrow to send. For other questions, click the options in the chat." },
  { target: "submit", title: "Submit", body: "Ends the test. Answers are final once sent and you cannot go back to earlier questions." },
];

export function WelcomeModal({ open, onTour, onSkip }: { open: boolean; onTour: () => void; onSkip: () => void }) {
  return (
    <Modal open={open} closable={false} width={460}>
      <div className="flex flex-col items-center px-8 pb-8 pt-9 text-center">
        <svg width="200" height="130" viewBox="0 0 200 130" aria-hidden>
          <rect x="18" y="14" width="164" height="100" rx="12" fill="var(--card)" />
          <rect x="30" y="26" width="34" height="76" rx="6" fill="var(--surface-dark)" />
          <rect x="35" y="32" width="24" height="18" rx="3" fill="var(--primary)" opacity="0.8" />
          <rect x="35" y="56" width="24" height="10" rx="2" fill="var(--surface-dark-2)" />
          <rect x="35" y="70" width="24" height="10" rx="2" fill="var(--surface-dark-2)" />
          <rect x="72" y="30" width="72" height="16" rx="8" fill="var(--line)" />
          <rect x="98" y="54" width="72" height="14" rx="7" fill="var(--ink)" />
          <rect x="72" y="76" width="86" height="16" rx="8" fill="var(--line)" />
          <circle cx="160" cy="24" r="12" fill="var(--primary)" />
          <path d="M154.5 24l3.6 3.6 6.5-7" stroke="var(--canvas)" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        </svg>
        <h2 className="mt-5 text-xl font-semibold">Welcome to your case</h2>
        <p className="mt-2 text-[14px] text-muted">Want to view our quick user guide?</p>
        <button onClick={onTour} className="mt-6 w-full rounded-lg bg-primary py-2.5 text-[14px] font-semibold text-on-dark hover:bg-primary-active" type="button">
          Take tour
        </button>
        <button onClick={onSkip} className="mt-3 text-[13px] text-ink hover:underline" type="button">
          No thanks, I&apos;ll take it from here
        </button>
        <p className="mt-5 text-[11.5px] text-muted">The timer starts after you close this window. Tour time does not count.</p>
      </div>
    </Modal>
  );
}

export function TourOverlay({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const s = STEPS[step];

  useLayoutEffect(() => {
    const measure = () => {
      const el = document.querySelector(`[data-tour="${s.target}"]`);
      setRect(el ? el.getBoundingClientRect() : null);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [s.target]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDone();
      if (e.key === "ArrowRight") setStep((x) => Math.min(STEPS.length - 1, x + 1));
      if (e.key === "ArrowLeft") setStep((x) => Math.max(0, x - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onDone]);

  const pad = 6;
  const tipW = 300;
  let tipStyle: React.CSSProperties = { left: "50%", top: "40%", transform: "translate(-50%,-50%)" };
  if (rect) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const below = rect.bottom + 14 + 170 < vh;
    const rightSide = rect.width < 260 && rect.right + 14 + tipW < vw && rect.height > 200;
    if (rightSide) tipStyle = { left: rect.right + 16, top: Math.min(vh - 200, rect.top + 20) };
    else
      tipStyle = {
        left: Math.max(12, Math.min(vw - tipW - 12, rect.left + rect.width / 2 - tipW / 2)),
        top: below ? rect.bottom + 14 : Math.max(12, rect.top - 14 - 170),
      };
  }

  return (
    <div className="fixed inset-0 z-[60]">
      {rect ? (
        <div
          className="pointer-events-none absolute rounded-xl"
          style={{
            left: rect.left - pad,
            top: rect.top - pad,
            width: rect.width + pad * 2,
            height: rect.height + pad * 2,
            boxShadow: "0 0 0 9999px color-mix(in srgb, var(--surface-dark) 62%, transparent)",
            outline: "2px solid var(--primary)",
          }}
        />
      ) : (
        <div className="absolute inset-0 bg-surface-dark/60" />
      )}
      <div className="cr-fade-in absolute rounded-xl bg-card p-4" style={{ ...tipStyle, width: tipW }}>
        <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">
          Step {step + 1} of {STEPS.length}
        </div>
        <div className="mt-1 text-[15px] font-semibold">{s.title}</div>
        <p className="mt-1 text-[13px] leading-relaxed text-muted">{s.body}</p>
        <div className="mt-4 flex items-center justify-between">
          <button onClick={onDone} className="text-[12.5px] text-muted hover:underline" type="button">
            Skip tour
          </button>
          <div className="flex gap-2">
            {step > 0 && (
              <button onClick={() => setStep(step - 1)} className="rounded-lg px-3 py-1.5 text-[13px] text-ink hover:bg-canvas" type="button">
                Back
              </button>
            )}
            <button
              onClick={() => (step === STEPS.length - 1 ? onDone() : setStep(step + 1))}
              className="rounded-lg bg-primary px-4 py-1.5 text-[13px] font-semibold text-on-dark hover:bg-primary-active"
              type="button"
            >
              {step === STEPS.length - 1 ? "Start case" : "Next"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
