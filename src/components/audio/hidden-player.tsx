import { useEffect, useRef } from "react";
import YouTubeVideo from "youtube-video-element/react";
import type CustomVideoElement from "youtube-video-element";
import { useIntervalStore } from "@/lib/store/use-interval-store";
import { useIntervalPrefsStore } from "@/lib/store/use-interval-prefs-store";
import { useCurrentItem, usePlaylist } from "@/hooks/use-playlist";

/**
 * The one audio source for the interval player. The app only ever queues
 * YouTube tracks, so this drives a single `<youtube-video>` element directly
 * instead of pulling in a multi-source player library for players we never use.
 */
export const HiddenPlayer = () => {
  const videoRef = useRef<CustomVideoElement | null>(null);

  const currentIndex = useIntervalStore((state) => state.currentIndex);
  const playing = useIntervalStore((state) => state.playing);
  const volume = useIntervalPrefsStore((state) => state.volume);
  const muted = useIntervalPrefsStore((state) => state.muted);
  const loop = useIntervalPrefsStore((state) => state.loop);
  const setPlayedSeconds = useIntervalStore((state) => state.setPlayedSeconds);
  const setDuration = useIntervalStore((state) => state.setDuration);
  const setError = useIntervalStore((state) => state.setError);
  const setCurrentIndex = useIntervalStore((state) => state.setCurrentIndex);
  const playNext = useIntervalStore((state) => state.playNext);
  const item = useCurrentItem();
  const playlist = usePlaylist();

  const src = item?.url;

  // The element autoplays only what the store says to play. Re-run when the
  // source changes so a track change while playing starts the new one.
  useEffect(() => {
    const element = videoRef.current;
    if (!element) return;

    if (playing) {
      void element.play().catch(() => {
        // Autoplay can be refused before a gesture; the play control retries.
      });
    } else {
      element.pause();
    }
  }, [playing, src]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.volume = volume;
  }, [volume]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = muted;
  }, [muted]);

  useEffect(() => {
    const element = videoRef.current;
    if (!element) return;

    const onTime = () => setPlayedSeconds(element.currentTime);
    const onDuration = () => setDuration(element.duration);
    const onError = () => setError("Playback error");
    const onEnded = () => {
      if (loop) {
        setPlayedSeconds(0);
      } else if (currentIndex >= 0 && currentIndex < playlist.length - 1) {
        playNext();
      } else {
        setPlayedSeconds(0);
        setCurrentIndex(0);
      }
    };

    element.addEventListener("timeupdate", onTime);
    element.addEventListener("durationchange", onDuration);
    element.addEventListener("error", onError);
    element.addEventListener("ended", onEnded);

    return () => {
      element.removeEventListener("timeupdate", onTime);
      element.removeEventListener("durationchange", onDuration);
      element.removeEventListener("error", onError);
      element.removeEventListener("ended", onEnded);
    };
  }, [
    loop,
    currentIndex,
    playlist.length,
    playNext,
    setPlayedSeconds,
    setDuration,
    setError,
    setCurrentIndex,
  ]);

  return (
    <div className="fixed">
      <YouTubeVideo
        ref={videoRef}
        src={src}
        className="size-0"
        style={{ width: 0, height: 0 }}
      />
    </div>
  );
};
