/** Age buckets shared by the session and page sidebars. */
export const GROUP_TITLES = {
  today: "Today",
  yesterday: "Yesterday",
  thisWeek: "This week",
  thisMonth: "This month",
  older: "Older",
} as const;

export type SidebarGroupKey = keyof typeof GROUP_TITLES;

const startOfDay = (date: Date): number =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

const addDays = (timestamp: number, days: number): number => {
  const date = new Date(timestamp);
  date.setDate(date.getDate() + days);
  return date.getTime();
};

/** Monday 00:00 of the current week, in local time. */
const startOfWeek = (todayStart: number): number => {
  const date = new Date(todayStart);
  const daysSinceMonday = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - daysSinceMonday);
  return date.getTime();
};

const startOfMonth = (todayStart: number): number => {
  const date = new Date(todayStart);
  date.setDate(1);
  return date.getTime();
};

/**
 * One calendar bucket per timestamp: today, yesterday, the current week from
 * Monday (excluding today and yesterday), the current month (excluding the
 * groups above), then older. The buckets never overlap.
 */
export const getTimeGroup = (
  timestamp: number,
  now: number = Date.now(),
): SidebarGroupKey => {
  const todayStart = startOfDay(new Date(now));
  const yesterdayStart = addDays(todayStart, -1);
  const weekStart = startOfWeek(todayStart);
  const monthStart = startOfMonth(todayStart);

  if (timestamp >= todayStart) return "today";
  if (timestamp >= yesterdayStart) return "yesterday";
  if (timestamp >= weekStart) return "thisWeek";
  if (timestamp >= monthStart) return "thisMonth";
  return "older";
};
