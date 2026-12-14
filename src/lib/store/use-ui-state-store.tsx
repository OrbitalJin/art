import { createJSONStorage, persist } from "zustand/middleware";
import { create } from "zustand";
import {
  normalizeIntervalState,
  type IntervalState,
} from "@/lib/interval/layout";
import type { SessionFilter } from "@/lib/session-filter";
import type { TaskFilter, View } from "@/lib/store/tasks/types";
import type { Workspace } from "@/lib/store/journal/types";

interface ChatState {
  sidebarOpen: boolean;
  railOpen: boolean;
  /** A peek shows one section; a pinned rail shows the whole stack. */
  railPinned: boolean;
  railSection: string | null;
  pinnedOpen: boolean;
  sessionsOpen: boolean;
  archivedOpen: boolean;
  settledOpen: boolean;
  todayOpen: boolean;
  yesterdayOpen: boolean;
  last7DaysOpen: boolean;
  olderOpen: boolean;
  /** Which slice of the list the sidebar head shows. */
  sessionFilter: SessionFilter;
}

interface JournalState {
  sidebarOpen: boolean;
  pinnedOpen: boolean;
  todayOpen: boolean;
  yesterdayOpen: boolean;
  last7DaysOpen: boolean;
  olderOpen: boolean;
  archivedOpen: boolean;
  zoomLevel: number;
  /** Tags filtering the journal sidebar; the page rail edits the same list. */
  selectedTags: string[];
  /** The workspace the sidebar header shows; sticky until a page opens. */
  workspace: Workspace;
}

interface TasksUIState {
  sidebarOpen: boolean;
  /** The calendar's day panel on the right; closed gives the grid the width. */
  calendarRailOpen: boolean;
  /** The header's view switcher, kept for visits that arrive without `?view`. */
  view: View;
  /** The quick view laid over the project scope: Today, Blocked, and so on. */
  filter: TaskFilter;
}

type IntervalUIState = IntervalState;

interface SettingsState {
  chatState: ChatState;
  journalState: JournalState;
  tasksState: TasksUIState;
  intervalState: IntervalUIState;
  settingsDialogOpen: boolean;
  updateDialogOpen: boolean;
  updateAvailable: boolean;
  setChatState: (partial: Partial<ChatState>) => void;
  setJournalState: (partial: Partial<JournalState>) => void;
  setTasksState: (partial: Partial<TasksUIState>) => void;
  setIntervalState: (partial: Partial<IntervalUIState>) => void;
  setSettingsDialogOpen: (open: boolean) => void;
  setUpdateDialogOpen: (open: boolean) => void;
  setUpdateAvailable: (available: boolean) => void;
}

type PersistedUIState = Pick<
  SettingsState,
  "chatState" | "journalState" | "tasksState" | "intervalState"
>;

export const useUIStateStore = create<SettingsState>()(
  persist(
    (set) => ({
      chatState: {
        sidebarOpen: false,
        railOpen: false,
        railPinned: false,
        railSection: null,
        pinnedOpen: true,
        sessionsOpen: true,
        archivedOpen: false,
        settledOpen: false,
        todayOpen: true,
        yesterdayOpen: true,
        last7DaysOpen: true,
        olderOpen: true,
        sessionFilter: "all",
      },
      journalState: {
        sidebarOpen: false,
        pinnedOpen: true,
        todayOpen: true,
        yesterdayOpen: true,
        last7DaysOpen: true,
        olderOpen: true,
        archivedOpen: false,
        zoomLevel: 100,
        selectedTags: [],
        workspace: "personal",
      },
      tasksState: {
        sidebarOpen: true,
        calendarRailOpen: true,
        view: "stream",
        filter: "none",
      },
      intervalState: normalizeIntervalState(null),
      settingsDialogOpen: false,
      updateDialogOpen: false,
      updateAvailable: false,
      setChatState: (partial: Partial<ChatState>) =>
        set((state) => ({ chatState: { ...state.chatState, ...partial } })),
      setJournalState: (partial: Partial<JournalState>) =>
        set((state) => ({ journalState: { ...state.journalState, ...partial } })),
      setTasksState: (partial: Partial<TasksUIState>) =>
        set((state) => ({ tasksState: { ...state.tasksState, ...partial } })),
      setIntervalState: (partial: Partial<IntervalUIState>) =>
        set((state) => ({
          intervalState: { ...state.intervalState, ...partial },
        })),
      setSettingsDialogOpen: (open: boolean) =>
        set({ settingsDialogOpen: open }),
      setUpdateDialogOpen: (open: boolean) => set({ updateDialogOpen: open }),
      setUpdateAvailable: (available: boolean) =>
        set({ updateAvailable: available }),
    }),
    {
      // View state only: a synchronous localStorage read means the first
      // render already sees the saved layout, with no hydration pass.
      name: "art-ui-state",
      version: 1,
      storage: createJSONStorage<PersistedUIState>(() => localStorage),
      partialize: (state): PersistedUIState => ({
        chatState: state.chatState,
        journalState: state.journalState,
        tasksState: state.tasksState,
        intervalState: state.intervalState,
      }),
      // A saved slice predates fields added here, so fold each one over its
      // defaults instead of letting a stored object replace the whole shape.
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<PersistedUIState>;
        return {
          ...current,
          ...saved,
          chatState: { ...current.chatState, ...saved.chatState },
          journalState: { ...current.journalState, ...saved.journalState },
          tasksState: { ...current.tasksState, ...saved.tasksState },
          intervalState: {
            ...current.intervalState,
            ...saved.intervalState,
          },
        } as SettingsState;
      },
      // The settled pile shipped open for a moment; close it once so people
      // meet the resting state, then respect their toggle from here on.
      migrate: (persisted) => {
        const state = persisted as Partial<PersistedUIState> | undefined;
        if (!state?.chatState) return state as PersistedUIState;
        return {
          ...state,
          chatState: { ...state.chatState, settledOpen: false },
        } as PersistedUIState;
      },
    },
  ),
);
