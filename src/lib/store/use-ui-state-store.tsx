import { persist } from "zustand/middleware";
import { createFileStorage } from "@/lib/store/persisted-storage";
import { create } from "zustand";
import {
  DEFAULT_LAYOUTS,
  type Edge,
  type IntervalLayouts,
  type Main,
} from "@/lib/interval/layout";

interface ChatState {
  sidebarOpen: boolean;
  railOpen: boolean;
  /** A peek shows one section; a pinned rail shows the whole stack. */
  railPinned: boolean;
  railSection: string | null;
  pinnedOpen: boolean;
  sessionsOpen: boolean;
  archivedOpen: boolean;
  todayOpen: boolean;
  yesterdayOpen: boolean;
  last7DaysOpen: boolean;
  olderOpen: boolean;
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
}

interface TasksUIState {
  sidebarOpen: boolean;
  /** The calendar's day panel on the right; closed gives the grid the width. */
  calendarRailOpen: boolean;
}

interface IntervalUIState extends IntervalLayouts {
  /** Which tile takes the big slot on the interval page. */
  main: Main;
  /** Which edge the big tile sits on. */
  edge: Edge;
}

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
  | "chatState"
  | "journalState"
  | "tasksState"
  | "intervalState"
  | "settingsDialogOpen"
  | "updateDialogOpen"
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
        todayOpen: true,
        yesterdayOpen: true,
        last7DaysOpen: true,
        olderOpen: true,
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
      },
      tasksState: {
        sidebarOpen: true,
        calendarRailOpen: true,
      },
      intervalState: {
        main: "clock",
        edge: "left",
        outer: {
          horizontal: { ...DEFAULT_LAYOUTS.outer.horizontal },
          vertical: { ...DEFAULT_LAYOUTS.outer.vertical },
        },
        inner: {
          horizontal: { ...DEFAULT_LAYOUTS.inner.horizontal },
          vertical: { ...DEFAULT_LAYOUTS.inner.vertical },
        },
      },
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
      name: "ui-state-storage",
      version: 10,
      storage: createFileStorage<PersistedUIState>("settings.json"),
      partialize: (state): PersistedUIState => ({
        chatState: state.chatState,
        journalState: state.journalState,
        tasksState: state.tasksState,
        intervalState: state.intervalState,
        settingsDialogOpen: state.settingsDialogOpen,
        updateDialogOpen: state.updateDialogOpen,
      }),
      // One idempotent pass: fill every field this store reads and drop keys
      // from retired features. Ordering bugs cannot creep back in.
      migrate: (persistedState: unknown) => {
        const state = persistedState as Partial<SettingsState> & {
          captureState?: unknown;
        };
        delete state.captureState;

        const journal = (state.journalState ?? {}) as Partial<JournalState>;
        state.journalState = {
          sidebarOpen: journal.sidebarOpen ?? false,
          pinnedOpen: journal.pinnedOpen ?? true,
          todayOpen: journal.todayOpen ?? true,
          yesterdayOpen: journal.yesterdayOpen ?? true,
          last7DaysOpen: journal.last7DaysOpen ?? true,
          olderOpen: journal.olderOpen ?? true,
          archivedOpen: journal.archivedOpen ?? false,
          zoomLevel: journal.zoomLevel ?? 100,
          selectedTags: journal.selectedTags ?? [],
        };

        const chat = (state.chatState ?? {}) as Partial<ChatState>;
        state.chatState = {
          sidebarOpen: chat.sidebarOpen ?? false,
          pinnedOpen: chat.pinnedOpen ?? true,
          sessionsOpen: chat.sessionsOpen ?? true,
          archivedOpen: chat.archivedOpen ?? false,
          todayOpen: chat.todayOpen ?? true,
          yesterdayOpen: chat.yesterdayOpen ?? true,
          last7DaysOpen: chat.last7DaysOpen ?? true,
          olderOpen: chat.olderOpen ?? true,
          railOpen: chat.railOpen ?? false,
          railPinned: chat.railPinned ?? true,
          railSection: chat.railSection ?? null,
        };

        const tasks = (state.tasksState ?? {}) as Partial<TasksUIState>;
        state.tasksState = {
          sidebarOpen: tasks.sidebarOpen ?? true,
          calendarRailOpen: tasks.calendarRailOpen ?? true,
        };

        const interval = (state.intervalState ?? {}) as Partial<IntervalUIState>;
        state.intervalState = {
          main: interval.main ?? "clock",
          edge: interval.edge ?? "left",
          outer: {
            horizontal:
              interval.outer?.horizontal ??
              { ...DEFAULT_LAYOUTS.outer.horizontal },
            vertical:
              interval.outer?.vertical ?? { ...DEFAULT_LAYOUTS.outer.vertical },
          },
          inner: {
            horizontal:
              interval.inner?.horizontal ??
              { ...DEFAULT_LAYOUTS.inner.horizontal },
            vertical:
              interval.inner?.vertical ?? { ...DEFAULT_LAYOUTS.inner.vertical },
          },
        };

        return state as SettingsState;
      },
    },
  ),
);
