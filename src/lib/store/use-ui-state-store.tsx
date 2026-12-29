import { createJSONStorage, persist } from "zustand/middleware";
import { create } from "zustand";
import {
  normalizeIntervalState,
  type IntervalState,
} from "@/lib/interval/layout";
import type { SessionFilter } from "@/lib/session-filter";
import type { SettingsSectionId } from "@/lib/settings-sections";
import type { TaskFilter, View } from "@/lib/store/tasks/types";
import type { Workspace } from "@/lib/store/journal/types";

interface ChatState {
  sidebarOpen: boolean;
  /** The docked right inspector is open at lg and up. */
  railOpen: boolean;
  /** Active inspector tab; shared by the session and page inspectors. */
  railSection: string | null;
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

interface JournalState {
  sidebarOpen: boolean;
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

export interface MemoryDialogRequest {
  compose?: "remember";
  prefill?: string;
}

interface TasksUIState {
  sidebarOpen: boolean;
  /** The header's view switcher, kept for visits that arrive without `?view`. */
  view: View;
  /** The quick view laid over the project scope: Today, Blocked, and so on. */
  filter: TaskFilter;
}

type IntervalUIState = IntervalState & { playerOpen: boolean };

const normalizeIntervalUIState = (value: unknown): IntervalUIState => {
  const playerOpen =
    value && typeof value === "object" && "playerOpen" in value
      ? (value as { playerOpen?: unknown }).playerOpen !== false
      : true;
  return { ...normalizeIntervalState(value), playerOpen };
};

interface SettingsState {
  chatState: ChatState;
  journalState: JournalState;
  tasksState: TasksUIState;
  intervalState: IntervalUIState;
  settingsDialogOpen: boolean;
  /** Memory's browser opens over the workspace instead of owning a page. */
  memoryDialogOpen: boolean;
  /** One-shot intent consumed when the Memory dialog mounts. */
  memoryDialogRequest: MemoryDialogRequest | null;
  /** The default-model picker opens above the app, not inside Settings. */
  settingsModelPickerOpen: boolean;
  /** The section Settings is showing; it opens here next time. */
  settingsSection: SettingsSectionId;
  updateAvailable: boolean;
  setChatState: (partial: Partial<ChatState>) => void;
  setJournalState: (partial: Partial<JournalState>) => void;
  setTasksState: (partial: Partial<TasksUIState>) => void;
  setIntervalState: (partial: Partial<IntervalUIState>) => void;
  openMemoryDialog: (request?: MemoryDialogRequest) => void;
  setMemoryDialogOpen: (open: boolean) => void;
  setSettingsDialogOpen: (open: boolean) => void;
  setSettingsModelPickerOpen: (open: boolean) => void;
  setSettingsSection: (section: SettingsSectionId) => void;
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
        sidebarOpen: true,
        railOpen: true,
        railSection: "overview",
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
      },
      journalState: {
        sidebarOpen: true,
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
      },
      tasksState: {
        sidebarOpen: true,
        view: "stream",
        filter: "none",
      },
      intervalState: normalizeIntervalUIState(null),
      settingsDialogOpen: false,
      memoryDialogOpen: false,
      memoryDialogRequest: null,
      settingsModelPickerOpen: false,
      settingsSection: "keys",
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
      openMemoryDialog: (request) =>
        set({ memoryDialogOpen: true, memoryDialogRequest: request ?? null }),
      setMemoryDialogOpen: (open) =>
        set({ memoryDialogOpen: open, memoryDialogRequest: null }),
      setSettingsDialogOpen: (open: boolean) =>
        set((state) => ({
          settingsDialogOpen: open,
          // Settings and its detached model picker are never visible together.
          settingsModelPickerOpen: open ? false : state.settingsModelPickerOpen,
        })),
      setSettingsModelPickerOpen: (open: boolean) =>
        set({ settingsModelPickerOpen: open }),
      setSettingsSection: (section: SettingsSectionId) =>
        set({ settingsSection: section }),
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
          intervalState: normalizeIntervalUIState(saved.intervalState),
        } as SettingsState;
      },
    },
  ),
);
