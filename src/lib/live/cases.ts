import kopico from "@/data/cases/live/live-kopico.json";
import velora from "@/data/cases/live/live-velora.json";
import clearflow from "@/data/cases/live/live-clearflow.json";
import breadlane from "@/data/cases/live/live-breadlane.json";
import aircon from "@/data/cases/live/live-aircon.json";
import type { LiveCase } from "./types";

// Live cases are read straight from the JSON files (not copied into the store), so edits apply at once.
export const LIVE_CASES = [kopico, velora, clearflow, breadlane, aircon] as unknown as LiveCase[];

export const liveCase = (id: string) => LIVE_CASES.find((c) => c.id === id) ?? null;
