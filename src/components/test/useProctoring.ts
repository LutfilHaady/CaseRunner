"use client";
import { useCallback, useEffect } from "react";
import type { ProctorEventType } from "@/lib/types";

/** Local-only proctoring simulation: logs tab switches / blur / clipboard attempts to the user's own store. */
export function useProctoring(attemptId: string, active: boolean) {
  const log = useCallback(
    (type: ProctorEventType, detail?: string) => {
      if (!active) return;
      fetch(`/api/attempts/${attemptId}/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, detail }),
        keepalive: true,
      }).catch(() => undefined);
    },
    [attemptId, active],
  );

  useEffect(() => {
    if (!active) return;
    const onVis = () => document.visibilityState === "hidden" && log("tab_hidden");
    const onBlur = () =>
      // If the tab became hidden, visibilitychange already logged it.
      setTimeout(() => {
        if (document.visibilityState === "visible" && !document.hasFocus()) log("window_blur");
      }, 80);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("blur", onBlur);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("blur", onBlur);
    };
  }, [active, log]);

  /** Spread onto the chat panel to block + log clipboard and context menu use. */
  const guard = {
    onCopy: (e: React.ClipboardEvent) => {
      e.preventDefault();
      log("copy");
    },
    onCut: (e: React.ClipboardEvent) => {
      e.preventDefault();
      log("cut");
    },
    onPaste: (e: React.ClipboardEvent) => {
      e.preventDefault();
      log("paste");
    },
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault();
      log("context_menu");
    },
  };
  return { guard };
}
