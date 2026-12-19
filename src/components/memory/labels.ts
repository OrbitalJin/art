import type { MemoryFilter } from "@/lib/memory/query";
import {
  MEMORY_KINDS,
  type MemoryKind,
  type MemoryStatus,
  type MemoryMode,
} from "@/lib/memory/types";

export const KIND_LABELS: Record<MemoryKind, string> = {
  fact: "Fact",
  preference: "Preference",
  person: "Person",
  project: "Project",
  event: "Event",
  rule: "Rule",
};

export const KIND_OPTIONS: { value: MemoryKind; label: string }[] =
  MEMORY_KINDS.map((kind) => ({ value: kind, label: KIND_LABELS[kind] }));

export const FILTERS: { value: MemoryFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "preference", label: "Preferences" },
  { value: "person", label: "People" },
  { value: "project", label: "Projects" },
  { value: "event", label: "Events" },
  { value: "fact", label: "Facts" },
  { value: "pending", label: "Pending" },
];

export const STATUS_LABELS: Record<MemoryStatus, string> = {
  active: "Active",
  pending: "Pending review",
  superseded: "Superseded",
  archived: "Archived",
};

export const IMPORTANCE_LABELS: Record<1 | 2 | 3, string> = {
  1: "Low",
  2: "Normal",
  3: "High",
};

export const MODE_LABELS: Record<MemoryMode, string> = {
  auto: "Auto-save",
  ask: "Ask first",
  off: "Off",
};
