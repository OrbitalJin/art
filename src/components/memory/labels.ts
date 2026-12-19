import type { MemoryFilter } from "@/lib/memory/query";
import {
  SHARD_KINDS,
  type ShardKind,
  type ShardStatus,
  type MemoryMode,
} from "@/lib/memory/types";

export const KIND_LABELS: Record<ShardKind, string> = {
  fact: "Fact",
  preference: "Preference",
  person: "Person",
  project: "Project",
  event: "Event",
  rule: "Rule",
};

export const KIND_OPTIONS: { value: ShardKind; label: string }[] =
  SHARD_KINDS.map((kind) => ({ value: kind, label: KIND_LABELS[kind] }));

export const FILTERS: { value: MemoryFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "preference", label: "Preferences" },
  { value: "person", label: "People" },
  { value: "project", label: "Projects" },
  { value: "event", label: "Events" },
  { value: "fact", label: "Facts" },
  { value: "pending", label: "Pending" },
];

export const STATUS_LABELS: Record<ShardStatus, string> = {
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
