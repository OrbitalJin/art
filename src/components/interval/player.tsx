import type React from "react";
import { useIntervalStore } from "@/lib/store/use-interval-store";
import { useIntervalPrefsStore } from "@/lib/store/use-interval-prefs-store";
import { useCurrentItem, usePlaylist, useProgress } from "@/hooks/use-playlist";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import { cn, getYoutubeThumbnail } from "@/lib/utils";
import { overlaySurfaceClassName } from "@/components/ui/overlay";
import {
  Ellipsis,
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

type PlayerVariant = "default" | "floating";

interface Props {
  variant?: PlayerVariant;
}

const formatTime = (seconds: number) => {
  if (!Number.isFinite(seconds)) return "0:00";

  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);

  return `${m}:${s.toString().padStart(2, "0")}`;
};

interface ControlButtonProps {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
  children: React.ReactNode;
}

const ControlButton: React.FC<ControlButtonProps> = ({
  label,
  onClick,
  disabled = false,
  active = false,
  children,
}) => {
  const buttonClassName = cn(
    "size-6 shrink-0 rounded-full text-content-secondary transition-colors duration-150",
    "hover:bg-accent hover:text-foreground",
    "disabled:opacity-40",
    active && "bg-accent text-primary",
  );

  return (
    <Button
      size="icon"
      variant="ghost"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={buttonClassName}
    >
      {children}
    </Button>
  );
};

const PlayButton: React.FC = () => {
  const item = useCurrentItem();
  const playing = useIntervalStore((state) => state.playing);
  const togglePlay = useIntervalStore((state) => state.togglePlay);

  const hasTrack = Boolean(item?.url);

  const buttonClassName = cn(
    "size-7 shrink-0 rounded-full bg-primary text-primary-foreground",
    "transition-colors duration-150 hover:brightness-110",
    "disabled:opacity-30",
  );

  return (
    <Button
      size="icon"
      variant="ghost"
      aria-label={playing ? "Pause" : "Play"}
      disabled={!hasTrack}
      onClick={togglePlay}
      className={buttonClassName}
    >
      {playing ? (
        <Pause className="size-3 fill-current" />
      ) : (
        <Play className="size-3 fill-current" />
      )}
    </Button>
  );
};

const TransportControls: React.FC = () => {
  const playlist = usePlaylist();
  const currentIndex = useIntervalStore((state) => state.currentIndex);
  const playNext = useIntervalStore((state) => state.playNext);
  const playPrevious = useIntervalStore((state) => state.playPrevious);

  const noPrevious = currentIndex <= 0;
  const noNext = currentIndex < 0 || currentIndex >= playlist.length - 1;

  return (
    <div className="flex items-center gap-0.5">
      <ControlButton
        label="Play previous track"
        disabled={noPrevious}
        onClick={playPrevious}
      >
        <SkipBack className="size-3.5" />
      </ControlButton>

      <PlayButton />

      <ControlButton
        label="Play next track"
        disabled={noNext}
        onClick={playNext}
      >
        <SkipForward className="size-3.5" />
      </ControlButton>
    </div>
  );
};

const VolumeToggle: React.FC = () => {
  const item = useCurrentItem();
  const volume = useIntervalPrefsStore((state) => state.volume);
  const muted = useIntervalPrefsStore((state) => state.muted);
  const toggleMute = useIntervalPrefsStore((state) => state.toggleMute);

  const hasTrack = Boolean(item?.url);
  const silent = muted || volume === 0;

  return (
    <ControlButton
      label={silent ? "Unmute" : "Mute"}
      disabled={!hasTrack}
      onClick={toggleMute}
    >
      {silent ? (
        <VolumeX className="size-3.5" />
      ) : (
        <Volume2 className="size-3.5" />
      )}
    </ControlButton>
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
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Player options"
            title="Player options"
            className="size-6 shrink-0 rounded-full text-content-secondary hover:bg-accent hover:text-foreground"
          />
        }
      >
        <Ellipsis className="size-3.5" />
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={6}
        className="w-56 gap-3 rounded-lg border border-border bg-popover p-3 text-popover-foreground shadow-none ring-0"
      >
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-2xs text-content-secondary">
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

        <div className="h-px bg-border/60" />

        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-xs text-foreground">
            <Repeat2 className="size-3.5 text-content-secondary" />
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

const Artwork: React.FC = () => {
  const item = useCurrentItem();
  const playing = useIntervalStore((state) => state.playing);

  const thumbnailUrl = getYoutubeThumbnail(item?.url || "");

  const frameClassName = cn(
    "size-9 shrink-0 overflow-hidden rounded-[7px] bg-muted ring-1 ring-inset transition-shadow duration-300",
    playing ? "ring-primary/40" : "ring-foreground/10",
  );

  const imageClassName = cn(
    "size-full object-cover transition-transform duration-300 hover:scale-105",
  );

  return (
    <div className={frameClassName}>
      {thumbnailUrl ? (
        <img
          src={thumbnailUrl}
          alt={item?.title || "Track artwork"}
          className={imageClassName}
        />
      ) : (
        <div className="flex size-full items-center justify-center">
          <Music
            strokeWidth={1.75}
            className="size-3.5 text-content-tertiary"
          />
        </div>
      )}
    </div>
  );
};

const TrackInfo: React.FC = () => {
  const item = useCurrentItem();
  const playedSeconds = useIntervalStore((state) => state.playedSeconds);
  const duration = useIntervalStore((state) => state.duration);

  const title = item?.title || "Nothing playing";
  const author = item
    ? item.author || "Unknown artist"
    : "Add a track from the queue";

  return (
    <div className="min-w-0 flex-1">
      <p
        className="truncate text-xs font-medium leading-4 text-foreground"
        title={title}
      >
        {title}
      </p>
      <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-2xs leading-4 text-content-secondary">
        <span className="truncate" title={author}>
          {author}
        </span>
        <span aria-hidden className="shrink-0 text-content-tertiary">
          ·
        </span>
        <span className="shrink-0 font-mono text-3xs tabular-nums">
          {formatTime(playedSeconds)} / {formatTime(duration)}
        </span>
      </div>
    </div>
  );
};

const PlayerError: React.FC = () => {
  const error = useIntervalStore((state) => state.error);

  if (!error) return null;

  const errorClassName = cn(
    "mt-2 rounded-md border border-destructive/20 bg-destructive/10",
    "px-2.5 py-1.5 text-2xs text-destructive",
  );

  return (
    <div className={errorClassName} role="alert">
      {error}
    </div>
  );
};

const PlayerProgress: React.FC = () => {
  const progress = useProgress();

  return (
    <Progress
      value={progress}
      aria-label="Playback progress"
      className="w-full [&_[data-slot=progress-track]]:h-0.5 [&_[data-slot=progress-track]]:rounded-full"
    />
  );
};

const PlayerActions: React.FC = () => (
  <div className="flex shrink-0 items-center gap-0.5">
    <TransportControls />
    <PlayerOptions />
  </div>
);

const FloatingPlayer: React.FC = () => {
  const surfaceClassName = cn(
    "flex w-80 max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden rounded-xl p-3",
    overlaySurfaceClassName,
    "shadow-none",
  );

  return (
    <div className={surfaceClassName}>
      <div className="flex min-w-0 items-center gap-2.5">
        <Artwork />
        <TrackInfo />
        <PlayerActions />
      </div>

      <div className="mt-2.5">
        <PlayerProgress />
      </div>
      <PlayerError />
    </div>
  );
};

const DefaultPlayer: React.FC = () => (
  <div className="shrink-0 bg-card px-4 pt-3.5 pb-3">
    <div className="flex min-w-0 items-center gap-2.5 pr-6">
      <Artwork />
      <TrackInfo />
      <PlayerActions />
    </div>

    <div className="mt-2.5">
      <PlayerProgress />
    </div>
    <PlayerError />
  </div>
);

export const Player: React.FC<Props> = ({ variant = "default" }) => {
  if (variant === "floating") return <FloatingPlayer />;

  return <DefaultPlayer />;
};
