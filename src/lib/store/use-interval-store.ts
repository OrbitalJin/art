import { create } from "zustand";
import { persist } from "zustand/middleware";
import { createFileStorage } from "@/lib/store/persisted-storage";
import { toast } from "sonner";
import { isYoutubeUrl } from "@/hooks/use-audio-metadata";

interface PlayerState {
  currentIndex: number;
  playlist: string[];
  playing: boolean;
  error: string | null;
  playedSeconds: number;
  duration: number;

  setCurrentIndex: (index: number) => void;
  setPlaying: (state: boolean) => void;
  setError: (error: string | null) => void;
  setPlayedSeconds: (seconds: number) => void;
  setDuration: (duration: number) => void;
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

      playlist: ["https://youtu.be/8ugK6BCZzyY?si=wcd5O2Or7W0eMK0Q"],
      memoContent: "",

      setCurrentIndex: (index: number) => {
        set(() => ({
          currentIndex: index,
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
            ? { currentIndex: state.playlist.length, playing: true, playedSeconds: 0 }
            : {}),
        });
      },

      removeFromPlaylist: (index: number) => {
        const state = get();
        const url = state.playlist[index];
        if (!url) return;
        const newPlaylist = state.playlist.filter((u) => u !== url);
        const { currentIndex } = state;
        set({
          playlist: newPlaylist,
          currentIndex:
            index === currentIndex
              ? -1
              : currentIndex > index
                ? currentIndex - 1
                : currentIndex,
          playing: index === currentIndex ? false : state.playing,
        });
      },

      clearPlaylist: () => {
        set({
          playlist: [],
          currentIndex: -1,
          playing: false,
        });
      },

      setPlaying: (state: boolean) => {
        set({ playing: state });
      },

      setError: (error: string | null) => {
        set({ error });
      },

      setPlayedSeconds: (seconds: number) => {
        set({ playedSeconds: seconds });
      },

      setDuration: (duration: number) => {
        set({ duration });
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
        set({ currentIndex: currentIndex + 1, playedSeconds: 0 });
      },

      playPrevious: () => {
        const { currentIndex } = get();
        if (currentIndex <= 0) return;
        set({ currentIndex: currentIndex - 1, playedSeconds: 0 });
      },

      playAt: (index: number) => {
        const { playlist } = get();
        if (index < 0 || index >= playlist.length) return;
        set({ currentIndex: index, playing: true, playedSeconds: 0 });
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
