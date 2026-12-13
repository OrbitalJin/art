import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

interface IntervalPrefsState {
  sessionCount: number;
  focusTime: number;
  shortBreakTime: number;
  longBreakTime: number;
  volume: number;
  muted: boolean;
  loop: boolean;
  fullscreen: boolean;

  setFullscreen: (state: boolean) => void;
  setSessionCount: (count: number) => void;
  setFocusTime: (time: number) => void;
  setShortBreakTime: (time: number) => void;
  setLongBreakTime: (time: number) => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  toggleLoop: () => void;
}

type PersistedIntervalPrefs = Pick<
  IntervalPrefsState,
  | "sessionCount"
  | "focusTime"
  | "shortBreakTime"
  | "longBreakTime"
  | "volume"
  | "muted"
  | "loop"
  | "fullscreen"
>;

const initialState: PersistedIntervalPrefs = {
  sessionCount: 4,
  focusTime: 25,
  shortBreakTime: 5,
  longBreakTime: 15,
  volume: 0.5,
  muted: false,
  loop: false,
  fullscreen: false,
};

/**
 * How the timer and player are configured. Kept out of the interval store so
 * a preference change is a localStorage write, not a rewrite of the file that
 * holds the memo and playlist.
 */
export const useIntervalPrefsStore = create<IntervalPrefsState>()(
  persist(
    (set) => ({
      ...initialState,

      setFullscreen: (fullscreen) => set({ fullscreen }),

      setSessionCount: (count) =>
        set({ sessionCount: Math.max(1, Math.min(count, 30)) }),

      setFocusTime: (time) => set({ focusTime: Math.max(5, Math.min(time, 60)) }),

      setShortBreakTime: (time) =>
        set({ shortBreakTime: Math.max(5, Math.min(time, 60)) }),

      setLongBreakTime: (time) =>
        set({ longBreakTime: Math.max(5, Math.min(time, 60)) }),

      setVolume: (volume) => set({ volume: Math.max(0, Math.min(volume, 1)) }),

      toggleMute: () => set((state) => ({ muted: !state.muted })),

      toggleLoop: () => set((state) => ({ loop: !state.loop })),
    }),
    {
      name: "art-interval-prefs",
      storage: createJSONStorage<PersistedIntervalPrefs>(() => localStorage),
      partialize: (state): PersistedIntervalPrefs => ({
        sessionCount: state.sessionCount,
        focusTime: state.focusTime,
        shortBreakTime: state.shortBreakTime,
        longBreakTime: state.longBreakTime,
        volume: state.volume,
        muted: state.muted,
        loop: state.loop,
        fullscreen: state.fullscreen,
      }),
    },
  ),
);
