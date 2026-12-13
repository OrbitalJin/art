/** Age buckets shared by the session and page sidebars. */
export const GROUP_TITLES = {
  today: "Today",
  yesterday: "Yesterday",
  last7Days: "Last 7 days",
  older: "Older",
} as const;

export type SidebarGroupKey = keyof typeof GROUP_TITLES;

export const getTimeGroup = (timestamp: number): SidebarGroupKey => {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayStartMs = todayStart.getTime();

  if (timestamp >= todayStartMs) return "today";
  if (timestamp >= todayStartMs - 86_400_000) return "yesterday";
  if (timestamp >= todayStartMs - 7 * 86_400_000) return "last7Days";
  return "older";
};
