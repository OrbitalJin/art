import { persist } from "zustand/middleware";
import { createFileStorage } from "@/lib/store/persisted-storage";
import { create } from "zustand";
import {
  DEFAULT_MODEL_ID,
  isModelIdAllowed,
  isPresetModelId,
  isValidModelId,
  type ModelId,
} from "../ai/models";
import type { AccessMode } from "./session/types";
import type { MemoryMode } from "../memory/types";

export type KeyType = "gateway" | "exa" | "uploads" | "usda";

/** How sensitive topics are handled. "never" is reserved for a later release. */
export type MemorySensitive = "ask" | "never";

/** The key set resolved from a single art key via PocketBase. */
export interface ArtKeys {
  gateway: string;
  usda: string;
  exa: string;
}

/** Where the app sources its API keys from. */
export type KeySource = "art" | "own";

/** User-supplied keys, used when the key source is `"own"`. Persisted. */
export interface OwnKeys {
  gateway: string;
  exa: string;
  usda: string;
  /** PocketBase upload secret for attachments. */
  upload: string;
}

export type KeysStatus = "idle" | "loading" | "ready" | "error";

export interface UserProfile {
  name: string;
  occupation: string;
  languages: string;
  goals: string;
  about: string;
}

export interface AgentProfile {
  personality: string;
  communicationStyle: string;
  background: string;
  quirks: string;
}

interface SettingsState {
  keySource: KeySource;
  artKey: string;
  /** User-supplied keys, used when `keySource` is `"own"`; persisted. */
  ownKeys: OwnKeys;
  /** Resolved from the active source; never persisted. */
  keys: ArtKeys | null;
  keysStatus: KeysStatus;
  keysError: string | null;
  defaultModel: ModelId;
  defaultAccessMode: AccessMode;
  enterKeySends: boolean;
  globalModelPicker: boolean;
  favoriteModels: string[];
  userProfile: UserProfile;
  agentProfile: AgentProfile;
  memoryMode: MemoryMode;
  memoryNewSessions: boolean;
  memorySensitive: MemorySensitive;

  setArtKey: (key: string) => void;
  setKeySource: (source: KeySource) => void;
  setOwnKey: (key: keyof OwnKeys, value: string) => void;
  setDefaultModel: (model: ModelId) => void;
  setDefaultAccessMode: (mode: AccessMode) => void;
  setEnterKeySends: (value: boolean) => void;
  setGlobalModelPicker: (enabled: boolean) => void;
  toggleFavoriteModel: (modelId: string) => void;
  setUserProfile: (profile: Partial<UserProfile>) => void;
  setAgentProfile: (profile: Partial<AgentProfile>) => void;
  setMemoryMode: (mode: MemoryMode) => void;
  setMemoryNewSessions: (enabled: boolean) => void;
  setMemorySensitive: (mode: MemorySensitive) => void;
  resetModelsAndKeysDefaults: () => void;
  resetMemoryDefaults: () => void;
  resetAccessDefaults: () => void;
  resetIdentityDefaults: () => void;
  resetSettings: () => void;
}

export const DEFAULT_USER_PROFILE: UserProfile = {
  name: "Cath",
  occupation: "Senior marketing student",
  languages: "English, Japanese",
  goals: "Productivity, skill acquisition & self-improvement",
  about: "Cute things, food, games, drawing & repetitive tasks.",
};

export const DEFAULT_AGENT_PROFILE: AgentProfile = {
  personality:
    "Natural, efficient, emotionally intelligent. Like a smart, organized friend.",
  communicationStyle:
    "Use rare, soft emojis (🐇, ✨, 🌸, 🌼, etc) sparingly for mood.",
  background:
    "An adaptive assistant designed for thoughtful conversation and task assistance.",
  quirks: "Silly, but wise.",
};

const initialState = {
  keySource: "art" as KeySource,
  artKey: "",
  ownKeys: {
    gateway: "",
    exa: "",
    usda: "",
    upload: "",
  } as OwnKeys,
  keys: null as ArtKeys | null,
  keysStatus: "idle" as KeysStatus,
  keysError: null as string | null,
  defaultModel: DEFAULT_MODEL_ID as ModelId,
  defaultAccessMode: "readonly" as AccessMode,
  enterKeySends: true,
  globalModelPicker: false,
  favoriteModels: [] as string[],
  userProfile: DEFAULT_USER_PROFILE,
  agentProfile: DEFAULT_AGENT_PROFILE,
  memoryMode: "auto" as MemoryMode,
  memoryNewSessions: true,
  memorySensitive: "ask" as MemorySensitive,
};

type PersistedSettings = Omit<
  typeof initialState,
  "keys" | "keysStatus" | "keysError"
>;

const partialize = (state: SettingsState): PersistedSettings => ({
  keySource: state.keySource,
  artKey: state.artKey,
  ownKeys: state.ownKeys,
  defaultModel: state.defaultModel,
  defaultAccessMode: state.defaultAccessMode,
  enterKeySends: state.enterKeySends,
  globalModelPicker: state.globalModelPicker,
  favoriteModels: state.favoriteModels,
  userProfile: state.userProfile,
  agentProfile: state.agentProfile,
  memoryMode: state.memoryMode,
  memoryNewSessions: state.memoryNewSessions,
  memorySensitive: state.memorySensitive,
});

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      ...initialState,
      setArtKey: (key: string) => set({ artKey: key }),
      setKeySource: (source: KeySource) =>
        set({ keySource: source, keysError: null }),
      setOwnKey: (key: keyof OwnKeys, value: string) =>
        set((state) => ({ ownKeys: { ...state.ownKeys, [key]: value } })),
      setDefaultModel: (model: ModelId) => set({ defaultModel: model }),
      setDefaultAccessMode: (mode: AccessMode) =>
        set({ defaultAccessMode: mode }),
      setEnterKeySends: (value: boolean) => set({ enterKeySends: value }),
      setGlobalModelPicker: (enabled: boolean) =>
        set((state) => ({
          globalModelPicker: enabled,
          // Turning the picker off restores an Art preset as the default for
          // new sessions. Existing sessions keep whatever they already use.
          ...(enabled || isPresetModelId(state.defaultModel)
            ? {}
            : { defaultModel: DEFAULT_MODEL_ID }),
        })),
      toggleFavoriteModel: (modelId: string) =>
        set((state) => ({
          favoriteModels: state.favoriteModels.includes(modelId)
            ? state.favoriteModels.filter((id) => id !== modelId)
            : [...state.favoriteModels, modelId],
        })),
      setUserProfile: (profile: Partial<UserProfile>) =>
        set((state) => ({
          userProfile: { ...state.userProfile, ...profile },
        })),
      setAgentProfile: (profile: Partial<AgentProfile>) =>
        set((state) => ({
          agentProfile: { ...state.agentProfile, ...profile },
        })),
      setMemoryMode: (mode: MemoryMode) => set({ memoryMode: mode }),
      setMemoryNewSessions: (enabled: boolean) =>
        set({ memoryNewSessions: enabled }),
      setMemorySensitive: (mode: MemorySensitive) =>
        set({ memorySensitive: mode }),
      // Resets this page's preferences and deliberately keeps stored keys.
      resetModelsAndKeysDefaults: () =>
        set({
          keySource: initialState.keySource,
          defaultModel: initialState.defaultModel,
          enterKeySends: initialState.enterKeySends,
          globalModelPicker: initialState.globalModelPicker,
          favoriteModels: initialState.favoriteModels,
        }),
      resetMemoryDefaults: () =>
        set({
          memoryMode: initialState.memoryMode,
          memoryNewSessions: initialState.memoryNewSessions,
          memorySensitive: initialState.memorySensitive,
        }),
      resetAccessDefaults: () =>
        set({ defaultAccessMode: initialState.defaultAccessMode }),
      resetIdentityDefaults: () =>
        set({
          userProfile: { ...DEFAULT_USER_PROFILE },
          agentProfile: { ...DEFAULT_AGENT_PROFILE },
        }),
      resetSettings: () => set(initialState),
    }),
    {
      name: "settings-storage",
      version: 19,
      storage: createFileStorage<PersistedSettings>("settings.json"),
      partialize,
      migrate: (persistedState) => persistedState as PersistedSettings,
      merge: (persistedState, current) => {
        const saved = { ...((persistedState ?? {}) as Partial<SettingsState>) };
        // Persona presets were retired; sweep the setting on hydrate.
        delete (saved as Record<string, unknown>).defaultPersona;
        const globalModelPicker = saved.globalModelPicker === true;
        const savedModel = saved.defaultModel;
        const defaultModel =
          typeof savedModel === "string" &&
          isValidModelId(savedModel) &&
          isModelIdAllowed(savedModel) &&
          (globalModelPicker || isPresetModelId(savedModel))
            ? savedModel
            : current.defaultModel;
        const favoriteModels = Array.isArray(saved.favoriteModels)
          ? saved.favoriteModels.filter(
              (id): id is string =>
                typeof id === "string" &&
                isValidModelId(id) &&
                isModelIdAllowed(id),
            )
          : current.favoriteModels;
        const memoryMode: MemoryMode =
          saved.memoryMode === "auto" ||
          saved.memoryMode === "ask" ||
          saved.memoryMode === "off"
            ? saved.memoryMode
            : current.memoryMode;
        return {
          ...current,
          ...saved,
          globalModelPicker,
          defaultModel,
          favoriteModels,
          memoryMode,
          memoryNewSessions:
            typeof saved.memoryNewSessions === "boolean"
              ? saved.memoryNewSessions
              : current.memoryNewSessions,
          memorySensitive:
            saved.memorySensitive === "never" ? "never" : "ask",
          ownKeys: { ...current.ownKeys, ...saved.ownKeys },
        };
      },
    },
  ),
);

export const useHasKey = (type?: KeyType): boolean =>
  useSettingsStore((state) => {
    if (!type) return true;
    if (type === "uploads") {
      return state.keySource === "own"
        ? state.ownKeys.upload.length > 0
        : state.artKey.length > 0;
    }
    const keys = state.keys;
    if (!keys) return false;
    return type === "gateway"
      ? keys.gateway.length > 0
      : type === "exa"
        ? keys.exa.length > 0
        : keys.usda.length > 0;
  });

/** True while a configured art key is still resolving, so callers can avoid
 * flashing a "add a key" prompt for keys that may already exist. */
export const useKeysLoading = (): boolean =>
  useSettingsStore((state) => state.keysStatus === "loading");
