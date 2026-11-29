"use client";
import { useEffect } from "react";

export function Modal({
  open,
  onClose,
  children,
  width = 520,
  dark = false,
  closable = true,
}: {
  open: boolean;
  onClose?: () => void;
  children: React.ReactNode;
  width?: number;
  dark?: boolean;
  closable?: boolean;
}) {
  useEffect(() => {
    if (!open || !closable) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, closable, onClose]);
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onMouseDown={(e) => closable && e.target === e.currentTarget && onClose?.()}
    >
      <div
        className={`cr-fade-in relative max-h-[92vh] w-full overflow-auto rounded-2xl shadow-2xl ${dark ? "bg-[#1f2124] text-white" : "bg-white"}`}
        style={{ maxWidth: width }}
        role="dialog"
        aria-modal
      >
        {closable && onClose && (
          <button
            onClick={onClose}
            className={`absolute right-3 top-3 rounded-full p-1.5 ${dark ? "text-gray-300 hover:bg-white/10" : "text-gray-500 hover:bg-gray-100"}`}
            aria-label="Close"
            type="button"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        )}
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  onConfirm,
  onCancel,
  busy,
}: {
  open: boolean;
  title: string;
  body: React.ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
}) {
  return (
    <Modal open={open} onClose={onCancel} width={440}>
      <div className="p-6">
        <h2 className="text-lg font-semibold">{title}</h2>
        <div className="mt-2 text-sm text-gray-600">{body}</div>
        <div className="mt-6 flex justify-end gap-2">
          <button onClick={onCancel} className="rounded-full px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100" type="button">
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={busy}
            className="rounded-full bg-cr-green px-5 py-2 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-60"
            type="button"
          >
            {busy ? "Submitting…" : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
