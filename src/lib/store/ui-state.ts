import {
  normalizeIntervalState,
  type IntervalState,
} from "@/lib/interval/layout";
import {
  SESSION_FILTERS,
  type SessionFilter,
} from "@/lib/session-filter";
import type { TaskFilter, View } from "@/lib/store/tasks/types";
import { WORKSPACES, type Workspace } from "@/lib/store/journal/types";
import {
  SIDECHAT_DOCK_DEFAULT_WIDTH,
  clampSideChatWidth,
} from "@/lib/sidechat/width";

export interface RailUIState {
  /** The floating rail is showing, either as a peek or the pinned stack. */
  railOpen: boolean;
  /** The floating rail is pinned open as the full stack. */
  railPinned: boolean;
  /** The section currently peeked from the floating icon strip. */
  railSection: string | null;
}

export interface ChatState extends RailUIState {
  sidebarOpen: boolean;
  /** The sidebar's Pinned group disclosure. */
  pinnedOpen: boolean;
  sessionsOpen: boolean;
  archivedOpen: boolean;
  settledOpen: boolean;
  todayOpen: boolean;
  yesterdayOpen: boolean;
  thisWeekOpen: boolean;
  thisMonthOpen: boolean;
  olderOpen: boolean;
  /** Which slice of the list the sidebar head shows. */
  sessionFilter: SessionFilter;
}

export interface JournalState extends RailUIState {
  sidebarOpen: boolean;
  /** The sidebar's Pinned group disclosure. */
  pinnedOpen: boolean;
  todayOpen: boolean;
  yesterdayOpen: boolean;
  thisWeekOpen: boolean;
  thisMonthOpen: boolean;
  olderOpen: boolean;
  archivedOpen: boolean;
  zoomLevel: number;
  /** Tags filtering the journal sidebar; the page rail edits the same list. */
  selectedTags: string[];
  /** The workspace the sidebar header shows; sticky until a page opens. */
  workspace: Workspace;
}

export interface TasksUIState {
  sidebarOpen: boolean;
  /** The calendar's day panel on the right; closed gives the grid the width. */
  calendarRailOpen: boolean;
  /** The header's view switcher, kept for visits that arrive without `?view`. */
  view: View;
  /** The quick view laid over the project scope: Today, Blocked, and so on. */
  filter: TaskFilter;
}

export type IntervalUIState = IntervalState & { playerOpen: boolean };

/** Shared by every side-chat target; the transcript itself is transient. */
export interface SideChatUIState {
  dockWidth: number;
}

export interface PersistedUIState {
  chatState: ChatState;
  journalState: JournalState;
  tasksState: TasksUIState;
  intervalState: IntervalUIState;
  sideChatState: SideChatUIState;
}

export const UI_STATE_VERSION = 3;

export const defaultChatState: ChatState = {
  sidebarOpen: true,
  railOpen: false,
  railPinned: false,
  railSection: null,
  pinnedOpen: true,
  sessionsOpen: true,
  archivedOpen: false,
  settledOpen: false,
  todayOpen: true,
  yesterdayOpen: true,
  thisWeekOpen: true,
  thisMonthOpen: true,
  olderOpen: true,
  sessionFilter: "all",
};

export const defaultJournalState: JournalState = {
  sidebarOpen: true,
  railOpen: false,
  railPinned: false,
  railSection: null,
  pinnedOpen: true,
  todayOpen: true,
  yesterdayOpen: true,
  thisWeekOpen: true,
  thisMonthOpen: true,
  olderOpen: true,
  archivedOpen: false,
  zoomLevel: 100,
  selectedTags: [],
  workspace: "personal",
};

export const defaultTasksState: TasksUIState = {
  sidebarOpen: true,
  calendarRailOpen: true,
  view: "stream",
  filter: "none",
};

export const defaultSideChatState: SideChatUIState = {
  dockWidth: SIDECHAT_DOCK_DEFAULT_WIDTH,
};

const TASK_VIEWS: readonly string[] = ["stream", "board", "calendar"];
const TASK_FILTERS: readonly string[] = [
  "none",
  "today",
  "week",
  "blocked",
  "nodate",
];

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const readBoolean = (value: unknown, fallback: boolean): boolean =>
  typeof value === "boolean" ? value : fallback;

const readStringOrNull = (value: unknown, fallback: string | null) =>
  typeof value === "string" || value === null ? value : fallback;

const readStringArray = (value: unknown, fallback: string[]): string[] =>
  Array.isArray(value)
    ? value.filter((entry): entry is string => typeof entry === "string")
    : fallback;

export const normalizeIntervalUIState = (
  value: unknown,
): IntervalUIState => {
  const playerOpen =
    value && typeof value === "object" && "playerOpen" in value
      ? (value as { playerOpen?: unknown }).playerOpen !== false
      : true;
  return { ...normalizeIntervalState(value), playerOpen };
};

export function normalizeChatState(value: unknown): ChatState {
  const raw = asRecord(value);
  return {
    ...defaultChatState,
    sidebarOpen: readBoolean(raw.sidebarOpen, defaultChatState.sidebarOpen),
    railOpen: readBoolean(raw.railOpen, defaultChatState.railOpen),
    railPinned: readBoolean(raw.railPinned, defaultChatState.railPinned),
    railSection: readStringOrNull(
      raw.railSection,
      defaultChatState.railSection,
    ),
    pinnedOpen: readBoolean(raw.pinnedOpen, defaultChatState.pinnedOpen),
    sessionsOpen: readBoolean(raw.sessionsOpen, defaultChatState.sessionsOpen),
    archivedOpen: readBoolean(raw.archivedOpen, defaultChatState.archivedOpen),
    settledOpen: readBoolean(raw.settledOpen, defaultChatState.settledOpen),
    todayOpen: readBoolean(raw.todayOpen, defaultChatState.todayOpen),
    yesterdayOpen: readBoolean(raw.yesterdayOpen, defaultChatState.yesterdayOpen),
    thisWeekOpen: readBoolean(raw.thisWeekOpen, defaultChatState.thisWeekOpen),
    thisMonthOpen: readBoolean(raw.thisMonthOpen, defaultChatState.thisMonthOpen),
    olderOpen: readBoolean(raw.olderOpen, defaultChatState.olderOpen),
    sessionFilter:
      typeof raw.sessionFilter === "string" &&
      (SESSION_FILTERS as readonly string[]).includes(raw.sessionFilter)
        ? (raw.sessionFilter as SessionFilter)
        : defaultChatState.sessionFilter,
  };
}

export function normalizeJournalState(value: unknown): JournalState {
  const raw = asRecord(value);
  return {
    ...defaultJournalState,
    sidebarOpen: readBoolean(raw.sidebarOpen, defaultJournalState.sidebarOpen),
    railOpen: readBoolean(raw.railOpen, defaultJournalState.railOpen),
    railPinned: readBoolean(raw.railPinned, defaultJournalState.railPinned),
    railSection: readStringOrNull(
      raw.railSection,
      defaultJournalState.railSection,
    ),
    pinnedOpen: readBoolean(raw.pinnedOpen, defaultJournalState.pinnedOpen),
    todayOpen: readBoolean(raw.todayOpen, defaultJournalState.todayOpen),
    yesterdayOpen: readBoolean(
      raw.yesterdayOpen,
      defaultJournalState.yesterdayOpen,
    ),
    thisWeekOpen: readBoolean(raw.thisWeekOpen, defaultJournalState.thisWeekOpen),
    thisMonthOpen: readBoolean(raw.thisMonthOpen, defaultJournalState.thisMonthOpen),
    olderOpen: readBoolean(raw.olderOpen, defaultJournalState.olderOpen),
    archivedOpen: readBoolean(raw.archivedOpen, defaultJournalState.archivedOpen),
    zoomLevel:
      typeof raw.zoomLevel === "number" && Number.isFinite(raw.zoomLevel)
        ? raw.zoomLevel
        : defaultJournalState.zoomLevel,
    selectedTags: readStringArray(
      raw.selectedTags,
      defaultJournalState.selectedTags,
    ),
    workspace:
      typeof raw.workspace === "string" &&
      (WORKSPACES as readonly string[]).includes(raw.workspace)
        ? (raw.workspace as Workspace)
        : defaultJournalState.workspace,
  };
}

export function normalizeTasksState(value: unknown): TasksUIState {
  const raw = asRecord(value);
  return {
    ...defaultTasksState,
    sidebarOpen: readBoolean(raw.sidebarOpen, defaultTasksState.sidebarOpen),
    calendarRailOpen: readBoolean(
      raw.calendarRailOpen,
      defaultTasksState.calendarRailOpen,
    ),
    view:
      typeof raw.view === "string" && TASK_VIEWS.includes(raw.view)
        ? (raw.view as View)
        : defaultTasksState.view,
    filter:
      typeof raw.filter === "string" && TASK_FILTERS.includes(raw.filter)
        ? (raw.filter as TaskFilter)
        : defaultTasksState.filter,
  };
}

export function normalizeSideChatState(value: unknown): SideChatUIState {
  const raw = asRecord(value);
  const width =
    typeof raw.dockWidth === "number" ? raw.dockWidth : Number.NaN;
  return {
    dockWidth: clampSideChatWidth(width),
  };
}

export function normalizePersistedUIState(
  value: unknown,
): PersistedUIState {
  const raw = asRecord(value);
  return {
    chatState: normalizeChatState(raw.chatState),
    journalState: normalizeJournalState(raw.journalState),
    tasksState: normalizeTasksState(raw.tasksState),
    intervalState: normalizeIntervalUIState(raw.intervalState),
    sideChatState: normalizeSideChatState(raw.sideChatState),
  };
}

/**
 * Version 1 stored the docked inspector's open/section in chatState and let
 * the Tasks calendar rail follow that same flag. Reset the new floating rails
 * closed, keep each page's sidebar/group state, and carry the old rail flag to
 * the Tasks calendar rail it used to control.
 */
export function migratePersistedUIState(
  value: unknown,
  fromVersion: number,
): PersistedUIState {
  const raw = asRecord(value);
  const next = normalizePersistedUIState(value);

  if (fromVersion < 2) {
    next.chatState.railOpen = false;
    next.chatState.railPinned = false;
    next.chatState.railSection = null;
    next.journalState.railOpen = false;
    next.journalState.railPinned = false;
    next.journalState.railSection = null;

    const oldTasks = asRecord(raw.tasksState);
    if (typeof oldTasks.calendarRailOpen !== "boolean") {
      const oldChat = asRecord(raw.chatState);
      next.tasksState.calendarRailOpen = readBoolean(
        oldChat.railOpen,
        next.tasksState.calendarRailOpen,
      );
    }
  }

  return next;
}
