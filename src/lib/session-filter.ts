import {
  Archive,
  CalendarDays,
  CalendarRange,
  CircleCheck,
  Clock,
  Layers,
  Pin,
  Sun,
  type LucideIcon,
} from "lucide-react";

import { getTimeGroup } from "@/lib/sidebar-groups";
import type { SessionMeta } from "@/lib/store/session/types";

export const SESSION_FILTERS = [
  "all",
  "pinned",
  "today",
  "yesterday",
  "thisWeek",
  "thisMonth",
  "older",
  "settled",
  "archived",
] as const;

export type SessionFilter = (typeof SESSION_FILTERS)[number];

/** "All" carries the list's own name: it is the unfiltered title. */
export const SESSION_FILTER_LABELS: Record<SessionFilter, string> = {
  all: "All sessions",
  pinned: "Pinned",
  today: "Today",
  yesterday: "Yesterday",
  thisWeek: "This week",
  thisMonth: "This month",
  older: "Older",
  settled: "Settled",
  archived: "Archived",
};

export const SESSION_FILTER_ICONS: Record<SessionFilter, LucideIcon> = {
  all: Layers,
  pinned: Pin,
  today: Sun,
  yesterday: Clock,
  thisWeek: CalendarDays,
  thisMonth: CalendarRange,
  older: CalendarDays,
  settled: CircleCheck,
  archived: Archive,
};

/** What a filtered, empty list says instead of "No sessions yet". */
export const SESSION_FILTER_EMPTY: Record<SessionFilter, string> = {
  all: "No sessions yet",
  pinned: "Nothing pinned",
  today: "No sessions today",
  yesterday: "No sessions yesterday",
  thisWeek: "No sessions this week",
  thisMonth: "No sessions this month",
  older: "Nothing older",
  settled: "Nothing settled",
  archived: "Nothing archived",
};

export interface SessionBuckets {
  /** Live rows: pinned or dated, neither settled nor archived. */
  active: SessionMeta[];
  pinned: SessionMeta[];
  today: SessionMeta[];
  yesterday: SessionMeta[];
  thisWeek: SessionMeta[];
  thisMonth: SessionMeta[];
  older: SessionMeta[];
  settled: SessionMeta[];
  archived: SessionMeta[];
}

const byUpdated = (a: SessionMeta, b: SessionMeta) => b.updatedAt - a.updatedAt;
const bySettled = (a: SessionMeta, b: SessionMeta) =>
  (b.settledAt ?? 0) - (a.settledAt ?? 0);

/**
 * Group sessions the way the sidebar draws them. A settled session leaves the
 * age buckets — it is a state, not an age — and archiving trumps everything.
 * Pinned rows stay out of the age buckets so one session never shows twice.
 */
export const bucketSessions = (sessions: SessionMeta[]): SessionBuckets => {
  const buckets: SessionBuckets = {
    active: [],
    pinned: [],
    today: [],
    yesterday: [],
    thisWeek: [],
    thisMonth: [],
    older: [],
    settled: [],
    archived: [],
  };

  for (const session of sessions) {
    if (session.archived) buckets.archived.push(session);
    else if (session.settledAt) buckets.settled.push(session);
    else {
      buckets.active.push(session);
      if (session.pinned) buckets.pinned.push(session);
      else buckets[getTimeGroup(session.updatedAt)].push(session);
    }
  }

  buckets.active.sort(byUpdated);
  buckets.pinned.sort(byUpdated);
  buckets.today.sort(byUpdated);
  buckets.yesterday.sort(byUpdated);
  buckets.thisWeek.sort(byUpdated);
  buckets.thisMonth.sort(byUpdated);
  buckets.older.sort(byUpdated);
  buckets.archived.sort(byUpdated);
  buckets.settled.sort(bySettled);

  return buckets;
};

/** The rows a filter selects, newest first. */
export const filterSessions = (
  buckets: SessionBuckets,
  filter: SessionFilter,
): SessionMeta[] => {
  switch (filter) {
    case "all":
      return buckets.active;
    case "pinned":
      return buckets.pinned;
    case "today":
      return buckets.today;
    case "yesterday":
      return buckets.yesterday;
    case "thisWeek":
      return buckets.thisWeek;
    case "thisMonth":
      return buckets.thisMonth;
    case "older":
      return buckets.older;
    case "settled":
      return buckets.settled;
    case "archived":
      return buckets.archived;
  }
};

export type SessionFilterCounts = Record<SessionFilter, number>;

/** Counts for the filter menu; they come from the same buckets as the list. */
export const sessionFilterCounts = (
  buckets: SessionBuckets,
): SessionFilterCounts => ({
  all: buckets.active.length,
  pinned: buckets.pinned.length,
  today: buckets.today.length,
  yesterday: buckets.yesterday.length,
  thisWeek: buckets.thisWeek.length,
  thisMonth: buckets.thisMonth.length,
  older: buckets.older.length,
  settled: buckets.settled.length,
  archived: buckets.archived.length,
});
