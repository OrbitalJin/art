/** The surfaces the theme preview can show. Shared by the editor and visuals. */
export const PREVIEW_TABS = [
  { value: "chat", label: "Chat" },
  { value: "journal", label: "Journal" },
  { value: "tasks", label: "Tasks" },
] as const;

export type PreviewTab = (typeof PREVIEW_TABS)[number]["value"];
