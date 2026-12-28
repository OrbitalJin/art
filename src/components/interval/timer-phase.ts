import type { SessionVariant } from "@/contexts/interval-context";

/** Accent per phase: focus uses the brand primary, breaks use verdigris / sky. */
export const PHASE_TONE: Record<
  SessionVariant,
  { label: string; dot: string; bar: string }
> = {
  focus: { label: "Focus", dot: "bg-primary", bar: "bg-primary" },
  shortBreak: {
    label: "Short break",
    dot: "bg-emerald-500",
    bar: "bg-emerald-500",
  },
  longBreak: { label: "Long break", dot: "bg-sky-500", bar: "bg-sky-500" },
};
