import { createJSONStorage, persist } from "zustand/middleware";
import { create } from "zustand";
import type { SettingsSectionId } from "@/lib/settings-sections";
import {
  UI_STATE_VERSION,
  defaultChatState,
  defaultJournalState,
  defaultTasksState,
  migratePersistedUIState,
  normalizeChatState,
  normalizeIntervalUIState,
  normalizeJournalState,
  normalizePersistedUIState,
  normalizeSideChatState,
  normalizeTasksState,
  defaultSideChatState,
  type ChatState,
  type IntervalUIState,
  type JournalState,
  type PersistedUIState,
  type SideChatUIState,
  type TasksUIState,
} from "@/lib/store/ui-state";

export interface MemoryDialogRequest {
  compose?: "remember";
  prefill?: string;
}

interface SettingsState {
  chatState: ChatState;
  journalState: JournalState;
  tasksState: TasksUIState;
  intervalState: IntervalUIState;
  sideChatState: SideChatUIState;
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
  setSideChatState: (partial: Partial<SideChatUIState>) => void;
  openMemoryDialog: (request?: MemoryDialogRequest) => void;
  setMemoryDialogOpen: (open: boolean) => void;
  setSettingsDialogOpen: (open: boolean) => void;
  setSettingsModelPickerOpen: (open: boolean) => void;
  setSettingsSection: (section: SettingsSectionId) => void;
  setUpdateAvailable: (available: boolean) => void;
}

export const useUIStateStore = create<SettingsState>()(
  persist(
    (set) => ({
      chatState: { ...defaultChatState },
      journalState: { ...defaultJournalState },
      tasksState: { ...defaultTasksState },
      intervalState: normalizeIntervalUIState(null),
      sideChatState: { ...defaultSideChatState },
      settingsDialogOpen: false,
      memoryDialogOpen: false,
      memoryDialogRequest: null,
      settingsModelPickerOpen: false,
      settingsSection: "keys",
      updateAvailable: false,
      setChatState: (partial: Partial<ChatState>) =>
        set((state) => ({
          chatState: normalizeChatState({ ...state.chatState, ...partial }),
        })),
      setJournalState: (partial: Partial<JournalState>) =>
        set((state) => ({
          journalState: normalizeJournalState({
            ...state.journalState,
            ...partial,
          }),
        })),
      setTasksState: (partial: Partial<TasksUIState>) =>
        set((state) => ({
          tasksState: normalizeTasksState({ ...state.tasksState, ...partial }),
        })),
      setIntervalState: (partial: Partial<IntervalUIState>) =>
        set((state) => ({
          intervalState: { ...state.intervalState, ...partial },
        })),
      setSideChatState: (partial: Partial<SideChatUIState>) =>
        set((state) => ({
          sideChatState: normalizeSideChatState({
            ...state.sideChatState,
            ...partial,
          }),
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
      version: UI_STATE_VERSION,
      storage: createJSONStorage<PersistedUIState>(() => localStorage),
      partialize: (state): PersistedUIState => ({
        chatState: state.chatState,
        journalState: state.journalState,
        tasksState: state.tasksState,
        intervalState: state.intervalState,
        sideChatState: state.sideChatState,
      }),
      migrate: (persisted, version) =>
        migratePersistedUIState(persisted, version),
      // A saved slice predates fields added here, so fold each one over its
      // defaults instead of letting a stored object replace the whole shape.
      merge: (persisted, current) => {
        const saved = normalizePersistedUIState(persisted);
        return {
          ...current,
          chatState: saved.chatState,
          journalState: saved.journalState,
          tasksState: saved.tasksState,
          intervalState: saved.intervalState,
          sideChatState: saved.sideChatState,
        } as SettingsState;
      },
    },
  ),
);
