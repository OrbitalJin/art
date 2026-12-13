import {
  Archive,
  CalendarDays,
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
  "older",
  "settled",
  "archived",
] as const;

export type SessionFilter = (typeof SESSION_FILTERS)[number];

/** "All" carries the list's own name: it is the unfiltered title. */
export const SESSION_FILTER_LABELS: Record<SessionFilter, string> = {
  all: "Sessions",
  pinned: "Pinned",
  today: "Today",
  yesterday: "Yesterday",
  older: "Older",
  settled: "Settled",
  archived: "Archived",
};

export const SESSION_FILTER_ICONS: Record<SessionFilter, LucideIcon> = {
  all: Layers,
  pinned: Pin,
  today: Sun,
  yesterday: Clock,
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
  last7Days: SessionMeta[];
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
    last7Days: [],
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
  buckets.last7Days.sort(byUpdated);
  buckets.older.sort(byUpdated);
  buckets.archived.sort(byUpdated);
  buckets.settled.sort(bySettled);

  return buckets;
};

/**
 * The rows a filter selects, newest first. "Older" absorbs the last-7-days
 * group: the filter names three ages, not the four the list sections use.
 */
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
    case "older":
      return [...buckets.last7Days, ...buckets.older];
    case "settled":
      return buckets.settled;
    case "archived":
      return buckets.archived;
  }
};

export type SessionFilterCounts = Record<SessionFilter, number>;

/** Counts for the filter menu; "all" is the live list, without the two piles. */
export const sessionFilterCounts = (
  buckets: SessionBuckets,
): SessionFilterCounts => ({
  all: buckets.active.length,
  pinned: buckets.pinned.length,
  today: buckets.today.length,
  yesterday: buckets.yesterday.length,
  older: buckets.last7Days.length + buckets.older.length,
  settled: buckets.settled.length,
  archived: buckets.archived.length,
});
