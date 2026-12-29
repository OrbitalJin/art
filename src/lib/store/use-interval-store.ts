import { create } from "zustand";
import { persist } from "zustand/middleware";
import { createFileStorage } from "@/lib/store/persisted-storage";
import { toast } from "sonner";
import { isYoutubeUrl } from "@/hooks/use-audio-metadata";
import { clampSeekTime } from "@/lib/interval/seek";

export interface SeekRequest {
  seconds: number;
  nonce: number;
}

interface PlayerState {
  currentIndex: number;
  playlist: string[];
  playing: boolean;
  error: string | null;
  playedSeconds: number;
  duration: number;
  /** Applied once by the hidden audio element, keyed by nonce. */
  seekRequest: SeekRequest | null;

  setCurrentIndex: (index: number) => void;
  setPlaying: (state: boolean) => void;
  setError: (error: string | null) => void;
  setPlayedSeconds: (seconds: number) => void;
  setDuration: (duration: number) => void;
  requestSeek: (seconds: number) => void;
  togglePlay: () => void;
  addToPlaylist: (url: string) => void;
  removeFromPlaylist: (index: number) => void;
  clearPlaylist: () => void;
  playNext: () => void;
  playPrevious: () => void;
  playAt: (index: number) => void;
}

interface IntervalState extends PlayerState {
  memoContent: string;
  setMemoContent: (content: string) => void;
}

export const useIntervalStore = create<IntervalState>()(
  persist(
    (set, get) => ({
      currentIndex: 0,
      playing: false,
      error: null,
      playedSeconds: 0,
      duration: 0,
      seekRequest: null,

      playlist: ["https://youtu.be/8ugK6BCZzyY?si=wcd5O2Or7W0eMK0Q"],
      memoContent: "",

      setCurrentIndex: (index: number) => {
        set((state) => ({
          currentIndex: index,
          ...(index !== state.currentIndex
            ? {
                playedSeconds: 0,
                duration: 0,
                seekRequest: null,
              }
            : {}),
        }));
      },

      addToPlaylist: (url: string) => {
        if (!isYoutubeUrl(url)) {
          toast.error("Please enter a valid YouTube URL");
          return;
        }
        const state = get();
        const found = state.playlist.find((u) => u === url);
        if (found) return;
        const newPlaylist = [...state.playlist, url];
        set({
          playlist: newPlaylist,
          ...(state.currentIndex === -1
            ? {
                currentIndex: state.playlist.length,
                playing: true,
                playedSeconds: 0,
                duration: 0,
                seekRequest: null,
                error: null,
              }
            : {}),
        });
      },

      removeFromPlaylist: (index: number) => {
        const state = get();
        const url = state.playlist[index];
        if (!url) return;
        const newPlaylist = state.playlist.filter((u) => u !== url);
        const { currentIndex } = state;
        const removingCurrent = index === currentIndex;
        set({
          playlist: newPlaylist,
          currentIndex: removingCurrent
            ? -1
            : currentIndex > index
              ? currentIndex - 1
              : currentIndex,
          playing: removingCurrent ? false : state.playing,
          ...(removingCurrent
            ? {
                playedSeconds: 0,
                duration: 0,
                seekRequest: null,
                error: null,
              }
            : {}),
        });
      },

      clearPlaylist: () => {
        set({
          playlist: [],
          currentIndex: -1,
          playing: false,
          playedSeconds: 0,
          duration: 0,
          seekRequest: null,
          error: null,
        });
      },

      setPlaying: (state: boolean) => {
        set({ playing: state });
      },

      setError: (error: string | null) => {
        set({ error });
      },

      setPlayedSeconds: (seconds: number) => {
        set({
          playedSeconds: Number.isFinite(seconds) ? Math.max(0, seconds) : 0,
        });
      },

      setDuration: (duration: number) => {
        set({
          duration:
            Number.isFinite(duration) && duration > 0 ? duration : 0,
        });
      },

      requestSeek: (seconds: number) => {
        const state = get();
        const hasTrack =
          state.currentIndex >= 0 &&
          state.currentIndex < state.playlist.length;
        if (!hasTrack) return;
        const target = clampSeekTime(seconds, state.duration);
        if (target === null) return;

        set({
          playedSeconds: target,
          seekRequest: {
            seconds: target,
            nonce: (state.seekRequest?.nonce ?? 0) + 1,
          },
        });
      },

      togglePlay: () => {
        set((state) => ({ playing: !state.playing, error: null }));
      },

      playNext: () => {
        const { currentIndex, playlist } = get();
        if (currentIndex < 0 || currentIndex >= playlist.length - 1) {
          set({ playing: false });
          return;
        }
        set({
          currentIndex: currentIndex + 1,
          playedSeconds: 0,
          duration: 0,
          seekRequest: null,
          error: null,
        });
      },

      playPrevious: () => {
        const { currentIndex } = get();
        if (currentIndex <= 0) return;
        set({
          currentIndex: currentIndex - 1,
          playedSeconds: 0,
          duration: 0,
          seekRequest: null,
          error: null,
        });
      },

      playAt: (index: number) => {
        const { playlist } = get();
        if (index < 0 || index >= playlist.length) return;
        set({
          currentIndex: index,
          playing: true,
          playedSeconds: 0,
          duration: 0,
          seekRequest: null,
          error: null,
        });
      },

      setMemoContent: (content: string) => {
        set(() => ({
          memoContent: content,
        }));
      },
    }),
    {
      // Only content lives here: the memo and the playlist. Timer and player
      // preferences are in `useIntervalPrefsStore`, which writes localStorage.
      name: "intervals-storage",
      version: 2,
      storage:
        createFileStorage<
          Pick<IntervalState, "currentIndex" | "playlist" | "memoContent">
        >("intervals.json"),
      partialize: (state) => ({
        currentIndex: state.currentIndex,
        playlist: state.playlist,
        memoContent: state.memoContent,
      }),
    },
  ),
);
