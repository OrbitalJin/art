import type React from "react";
import { useIntervalStore } from "@/lib/store/use-interval-store";
import { useIntervalPrefsStore } from "@/lib/store/use-interval-prefs-store";
import { useCurrentItem, usePlaylist, useProgress } from "@/hooks/use-playlist";
import { Slider } from "@/components/ui/slider";
import { cn, getYoutubeThumbnail } from "@/lib/utils";
import {
  Ellipsis,
  ListMusic,
  Music,
  Pause,
  Play,
  Repeat2,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Button } from "../ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "../ui/popover";
import { Switch } from "../ui/switch";

const formatTime = (seconds: number) => {
  if (!Number.isFinite(seconds)) return "0:00";

  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);

  return `${m}:${s.toString().padStart(2, "0")}`;
};

const VolumeToggle: React.FC = () => {
  const item = useCurrentItem();
  const volume = useIntervalPrefsStore((state) => state.volume);
  const muted = useIntervalPrefsStore((state) => state.muted);
  const toggleMute = useIntervalPrefsStore((state) => state.toggleMute);

  const hasTrack = Boolean(item?.url);
  const silent = muted || volume === 0;

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={silent ? "Unmute" : "Mute"}
      title={silent ? "Unmute" : "Mute"}
      disabled={!hasTrack}
      onClick={toggleMute}
      className="size-6 shrink-0 rounded-full text-muted-foreground hover:bg-accent hover:text-accent-foreground disabled:opacity-40"
    >
      {silent ? (
        <VolumeX className="size-3.5" />
      ) : (
        <Volume2 className="size-3.5" />
      )}
    </Button>
  );
};

const VolumeSlider: React.FC = () => {
  const item = useCurrentItem();
  const volume = useIntervalPrefsStore((state) => state.volume);
  const setVolume = useIntervalPrefsStore((state) => state.setVolume);
  const hasTrack = Boolean(item?.url);

  return (
    <Slider
      min={0}
      max={1}
      step={0.05}
      value={[volume]}
      onValueChange={(v) => setVolume(Array.isArray(v) ? v[0] : v)}
      disabled={!hasTrack}
    />
  );
};

const PlayerOptions: React.FC = () => {
  const volume = useIntervalPrefsStore((state) => state.volume);
  const muted = useIntervalPrefsStore((state) => state.muted);
  const loop = useIntervalPrefsStore((state) => state.loop);
  const toggleLoop = useIntervalPrefsStore((state) => state.toggleLoop);

  return (
    <Popover>
      <PopoverTrigger
        render={
          <button
            type="button"
            aria-label="Player options"
            title="Player options"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white outline-hidden backdrop-blur-md transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white/60"
          />
        }
      >
        <Ellipsis className="size-4" />
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={6}
        className="w-56 gap-3 rounded-lg border border-border bg-popover p-3 text-popover-foreground shadow-none ring-0"
      >
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-[10px] text-muted-foreground">
            <span>Volume</span>
            <span className="font-mono tabular-nums">
              {muted ? "Muted" : `${Math.round(volume * 100)}%`}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <VolumeToggle />
            <VolumeSlider />
          </div>
        </div>

        <div className="h-px bg-border" />

        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-xs text-foreground">
            <Repeat2 className="size-3.5 text-muted-foreground" />
            Loop track
          </span>
          <Switch
            size="sm"
            checked={loop}
            onCheckedChange={toggleLoop}
            aria-label="Loop track"
          />
        </div>
      </PopoverContent>
    </Popover>
  );
};

const FloatingControl: React.FC<{
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  active?: boolean;
  large?: boolean;
  children: React.ReactNode;
}> = ({ label, onClick, disabled = false, active = false, large = false, children }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    aria-pressed={active || undefined}
    disabled={disabled}
    onClick={onClick}
    className={cn(
      "flex shrink-0 items-center justify-center rounded-full text-white outline-hidden backdrop-blur-md transition-colors",
      "hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white/60",
      "disabled:pointer-events-none disabled:opacity-35",
      large ? "size-11 bg-white/15" : "size-9 bg-white/10",
      active && "bg-white/25",
    )}
  >
    {children}
  </button>
);

const FloatingPlayer: React.FC = () => {
  const item = useCurrentItem();
  const playlist = usePlaylist();
  const progress = useProgress();

  const currentIndex = useIntervalStore((state) => state.currentIndex);
  const playing = useIntervalStore((state) => state.playing);
  const error = useIntervalStore((state) => state.error);
  const playedSeconds = useIntervalStore((state) => state.playedSeconds);
  const duration = useIntervalStore((state) => state.duration);
  const togglePlay = useIntervalStore((state) => state.togglePlay);
  const playNext = useIntervalStore((state) => state.playNext);
  const playPrevious = useIntervalStore((state) => state.playPrevious);

  const loop = useIntervalPrefsStore((state) => state.loop);
  const toggleLoop = useIntervalPrefsStore((state) => state.toggleLoop);

  const thumbnailUrl = getYoutubeThumbnail(item?.url || "");
  const title = item?.title || "Nothing playing";
  const artist = item ? item.author || "Unknown artist" : "Add a track from the queue";
  const hasTrack = Boolean(item?.url);
  const noPrevious = currentIndex <= 0;
  const noNext = currentIndex < 0 || currentIndex >= playlist.length - 1;
  const clampedProgress = Math.max(0, Math.min(100, progress));

  return (
    <div className="relative isolate w-[340px] max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-[calc(var(--radius,0.5rem)*2.75)] border border-white/10 bg-card text-white shadow-xl">
      {thumbnailUrl ? (
        <img
          src={thumbnailUrl}
          alt=""
          draggable={false}
          className="absolute inset-0 -z-20 size-full scale-[1.8] object-cover blur-[3px] brightness-[0.55] saturate-[0.85]"
        />
      ) : (
        <div className="absolute inset-0 -z-20 bg-card" />
      )}
      <div
        className={cn(
          "absolute inset-0 -z-10",
          thumbnailUrl
            ? "bg-gradient-to-b from-black/45 via-black/55 to-black/75"
            : "bg-black/65",
        )}
      />

      <div className="relative flex flex-col px-4 pt-3.5 pb-5">
        <div className="flex items-center justify-between gap-3 text-[11px] font-medium text-white/80">
          <span className="truncate">Now playing</span>
          <span className="inline-flex shrink-0 items-center gap-1 text-white/70">
            <ListMusic className="size-3.5" />
            <span className="font-mono text-[9px] tabular-nums">
              {playlist.length}
            </span>
          </span>
        </div>

        <div className="mt-3.5 flex min-w-0 items-center justify-center gap-1.5 px-1">
          <Music className="size-3.5 shrink-0 text-white/85" />
          <p
            className="min-w-0 truncate text-[13px] leading-tight font-semibold tracking-[-0.01em] text-white"
            title={item ? `${title} · ${artist}` : title}
          >
            {title}
            {item?.author ? (
              <span className="font-normal text-white/75"> · {artist}</span>
            ) : null}
          </p>
        </div>

        <div
          role="progressbar"
          aria-label="Playback progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(clampedProgress)}
          className="relative mt-4 h-1.5 w-full rounded-full bg-white/25"
        >
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-white"
            style={{ width: `${clampedProgress}%` }}
          />
          <span
            aria-hidden="true"
            className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_0_4px_rgba(255,255,255,0.18)]"
            style={{ left: `${clampedProgress}%` }}
          />
        </div>

        <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-white/70 tabular-nums">
          <span>{formatTime(playedSeconds)}</span>
          <span>{formatTime(duration)}</span>
        </div>

        {error ? (
          <p
            role="alert"
            className="mt-2 rounded-md bg-destructive/25 px-2 py-1 text-[10px] text-white"
          >
            {error}
          </p>
        ) : null}

        <div className="mt-3 flex items-center justify-center gap-3">
          <FloatingControl
            label={loop ? "Disable loop" : "Loop track"}
            active={loop}
            onClick={toggleLoop}
          >
            <Repeat2 className="size-4" />
          </FloatingControl>
          <FloatingControl
            label="Play previous track"
            disabled={noPrevious}
            onClick={playPrevious}
          >
            <SkipBack className="size-4" />
          </FloatingControl>
          <FloatingControl
            large
            label={playing ? "Pause" : "Play"}
            disabled={!hasTrack}
            onClick={togglePlay}
          >
            {playing ? (
              <Pause className="size-4 fill-current" />
            ) : (
              <Play className="size-4 fill-current" />
            )}
          </FloatingControl>
          <FloatingControl
            label="Play next track"
            disabled={noNext}
            onClick={playNext}
          >
            <SkipForward className="size-4" />
          </FloatingControl>
          <PlayerOptions />
        </div>
      </div>
    </div>
  );
};

export const Player: React.FC<{ variant?: "floating" }> = () => (
  <FloatingPlayer />
);
