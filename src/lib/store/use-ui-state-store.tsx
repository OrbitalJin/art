import { persist } from "zustand/middleware";
import { createFileStorage } from "@/lib/store/persisted-storage";
import { create } from "zustand";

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

interface SettingsState {
  chatState: ChatState;
  journalState: JournalState;
  tasksState: TasksUIState;
  settingsDialogOpen: boolean;
  updateDialogOpen: boolean;
  updateAvailable: boolean;
  setChatState: (partial: Partial<ChatState>) => void;
  setJournalState: (partial: Partial<JournalState>) => void;
  setTasksState: (partial: Partial<TasksUIState>) => void;
  setSettingsDialogOpen: (open: boolean) => void;
  setUpdateDialogOpen: (open: boolean) => void;
  setUpdateAvailable: (available: boolean) => void;
}

type PersistedUIState = Pick<
  SettingsState,
  | "chatState"
  | "journalState"
  | "tasksState"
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
      settingsDialogOpen: false,
      updateDialogOpen: false,
      updateAvailable: false,
      setChatState: (partial: Partial<ChatState>) =>
        set((state) => ({ chatState: { ...state.chatState, ...partial } })),
      setJournalState: (partial: Partial<JournalState>) =>
        set((state) => ({ journalState: { ...state.journalState, ...partial } })),
      setTasksState: (partial: Partial<TasksUIState>) =>
        set((state) => ({ tasksState: { ...state.tasksState, ...partial } })),
      setSettingsDialogOpen: (open: boolean) =>
        set({ settingsDialogOpen: open }),
      setUpdateDialogOpen: (open: boolean) => set({ updateDialogOpen: open }),
      setUpdateAvailable: (available: boolean) =>
        set({ updateAvailable: available }),
    }),
    {
      name: "ui-state-storage",
      version: 9,
      storage: createFileStorage<PersistedUIState>("settings.json"),
      partialize: (state): PersistedUIState => ({
        chatState: state.chatState,
        journalState: state.journalState,
        tasksState: state.tasksState,
        settingsDialogOpen: state.settingsDialogOpen,
        updateDialogOpen: state.updateDialogOpen,
      }),
      migrate: (persistedState: unknown, version: number) => {
        const state = persistedState as Partial<SettingsState> & {
          captureState?: unknown;
        };
        if (version < 3) {
          delete state.captureState;
        }
        if (version < 4) {
          const journal = (state.journalState ?? {}) as Record<string, unknown>;
          state.journalState = {
            sidebarOpen: (journal.sidebarOpen as boolean) ?? false,
            pinnedOpen: (journal.pinnedOpen as boolean) ?? true,
            archivedOpen: (journal.archivedOpen as boolean) ?? false,
            zoomLevel: (journal.zoomLevel as number) ?? 100,
            selectedTags: (journal.selectedTags as string[]) ?? [],
            todayOpen: true,
            yesterdayOpen: true,
            last7DaysOpen: true,
            olderOpen: true,
          };
        }
        if (version < 5) {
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
        }
        if (version < 6) {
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
        }
        if (version < 9) {
          const tasks = (state.tasksState ?? {}) as Partial<TasksUIState>;
          state.tasksState = {
            sidebarOpen: tasks.sidebarOpen ?? true,
            calendarRailOpen: true,
          };
        }
        if (version < 7) {
          const chat = (state.chatState ?? {}) as Partial<ChatState>;
          state.chatState = {
            ...(state.chatState as ChatState),
            // Existing rails keep the full stack; a peek is opt-in, per target.
            railPinned: chat.railPinned ?? true,
          };
        }
        return state as SettingsState;
      },
    },
  ),
);
