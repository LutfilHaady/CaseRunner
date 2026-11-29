"use client";
import { timeOfDay } from "@/lib/format";

export function BotAvatar() {
  return (
    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cr-teal text-white shadow-sm">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
        <rect x="5" y="8" width="14" height="10" rx="3" />
        <path d="M12 4v4M9 13h.01M15 13h.01" strokeLinecap="round" />
      </svg>
    </div>
  );
}

export function BotMessage({
  children,
  at,
  header,
  showAvatar = true,
  wide = false,
}: {
  children: React.ReactNode;
  at?: string | number | null;
  header?: string;
  showAvatar?: boolean;
  wide?: boolean;
}) {
  return (
    <div className="cr-fade-in flex items-start gap-2.5">
      <div className="w-8 shrink-0">{showAvatar && <BotAvatar />}</div>
      <div className={`min-w-0 ${wide ? "w-full max-w-[720px]" : "max-w-[620px]"}`}>
        <div className="rounded-2xl rounded-tl-md bg-cr-bubble px-4 py-3 text-[14px] leading-relaxed text-cr-ink">
          {header && <div className="mb-1 font-bold">{header}</div>}
          {children}
        </div>
        {at && <div className="mt-1 pl-1 text-[11px] text-gray-400">{timeOfDay(at)}</div>}
      </div>
    </div>
  );
}

export function UserMessage({ text, at, muted = false }: { text: string; at: string; muted?: boolean }) {
  return (
    <div className="cr-fade-in flex flex-col items-end">
      <div
        className={`max-w-[560px] whitespace-pre-line rounded-[20px] rounded-br-md px-4 py-2.5 text-[14px] leading-relaxed ${
          muted ? "bg-gray-200 italic text-gray-500" : "bg-cr-blue text-white"
        }`}
      >
        {text}
      </div>
      <div className="mt-1 pr-1 text-[11px] text-gray-400">{timeOfDay(at)}</div>
    </div>
  );
}

export function TypingIndicator() {
  return (
    <div className="flex items-start gap-2.5">
      <BotAvatar />
      <div className="flex gap-1 rounded-2xl rounded-tl-md bg-cr-bubble px-4 py-3.5">
        <span className="cr-dot h-2 w-2 rounded-full bg-gray-400" />
        <span className="cr-dot h-2 w-2 rounded-full bg-gray-400" />
        <span className="cr-dot h-2 w-2 rounded-full bg-gray-400" />
      </div>
    </div>
  );
}

export function Paragraphs({ text }: { text: string }) {
  return (
    <div className="space-y-2">
      {text.split(/\n\s*\n/).map((p, i) => (
        <p key={i} className="whitespace-pre-line">
          {p}
        </p>
      ))}
    </div>
  );
}
