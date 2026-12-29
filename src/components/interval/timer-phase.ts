import type { SessionVariant } from "@/contexts/interval-context";

/** Accent per phase: focus uses the brand primary, breaks use verdigris / sky. */
export const PHASE_TONE: Record<
  SessionVariant,
  { label: string; bar: string }
> = {
  focus: { label: "Focus", bar: "bg-primary" },
  shortBreak: { label: "Short break", bar: "bg-emerald-500" },
  longBreak: { label: "Long break", bar: "bg-sky-500" },
};
