import { useState } from "react";
import {
  FastForward,
  Pause,
  Play,
  Repeat2,
  Rewind,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { PlaybackSeekBar } from "@/components/interval/seek-bar";
import { PlaylistMenuButton } from "@/components/interval/playlist-menu";
import { useCurrentItem, usePlaylist } from "@/hooks/use-playlist";
import {
  SKIP_STEP_SECONDS,
  hasSeekableDuration,
  skipSeekTarget,
} from "@/lib/interval/seek";
import { useIntervalPrefsStore } from "@/lib/store/use-interval-prefs-store";
import { useIntervalStore } from "@/lib/store/use-interval-store";
import { cn, getYoutubeThumbnail } from "@/lib/utils";

const railButtonClassName =
  "size-7 shrink-0 rounded-full text-content-secondary hover:bg-accent hover:text-accent-foreground";

const TrackArtwork: React.FC<{ item: { url: string; title?: string } | null }> = ({
  item,
}) => {
  const thumbnailUrl = getYoutubeThumbnail(item?.url || "");

  return (
    <span className="relative flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-[6px] bg-muted text-muted-foreground">
      {thumbnailUrl ? (
        <img
          src={thumbnailUrl}
          alt=""
          draggable={false}
          className="size-full object-cover"
        />
      ) : (
        <span className="text-[8px]">Album art</span>
      )}
    </span>
  );
};

const VolumeControl: React.FC<{
  disabled: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}> = ({ disabled, open, onOpenChange }) => {
  const volume = useIntervalPrefsStore((state) => state.volume);
  const muted = useIntervalPrefsStore((state) => state.muted);
  const setVolume = useIntervalPrefsStore((state) => state.setVolume);
  const toggleMute = useIntervalPrefsStore((state) => state.toggleMute);
  const silent = muted || volume === 0;

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Volume"
            title="Volume"
            disabled={disabled}
            className={railButtonClassName}
          />
        }
      >
        {silent ? (
          <VolumeX className="size-3.5" />
        ) : (
          <Volume2 className="size-3.5" />
        )}
      </PopoverTrigger>

      <PopoverContent
        align="center"
        side="top"
        sideOffset={20}
        className="w-auto min-w-0 gap-0 rounded-full border border-border bg-popover p-0 text-popover-foreground shadow-lg ring-0"
      >
        <div className="flex items-center gap-2.5 py-1.5 pr-3 pl-2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={silent ? "Unmute" : "Mute"}
            title={silent ? "Unmute" : "Mute"}
            onClick={toggleMute}
            disabled={disabled}
            className="size-6 shrink-0 rounded-full text-content-secondary hover:bg-accent hover:text-foreground"
          >
            {silent ? (
              <VolumeX className="size-3" />
            ) : (
              <Volume2 className="size-3" />
            )}
          </Button>
          <div className="w-[112px]">
            <Slider
              orientation="horizontal"
              aria-label="Volume"
              min={0}
              max={1}
              step={0.05}
              value={[volume]}
              disabled={disabled}
              onValueChange={(value) => {
                const next = Array.isArray(value) ? value[0] : value;
                setVolume(next);
                if (next > 0 && muted) toggleMute();
              }}
            />
          </div>
          <span className="min-w-8 text-right font-mono text-[10px] leading-none text-muted-foreground tabular-nums">
            {silent ? "Muted" : `${Math.round(volume * 100)}%`}
          </span>
        </div>
      </PopoverContent>
    </Popover>
  );
};

/**
 * The Interval page's footer player. It owns a real row in the page layout, so
 * it never overlaps the timer's controls (including fullscreen) or the memo.
 */
export const PlayerRail: React.FC = () => {
  const item = useCurrentItem();
  const playlist = usePlaylist();

  const currentIndex = useIntervalStore((state) => state.currentIndex);
  const playing = useIntervalStore((state) => state.playing);
  const error = useIntervalStore((state) => state.error);
  const playedSeconds = useIntervalStore((state) => state.playedSeconds);
  const duration = useIntervalStore((state) => state.duration);
  const togglePlay = useIntervalStore((state) => state.togglePlay);
  const playNext = useIntervalStore((state) => state.playNext);
  const playPrevious = useIntervalStore((state) => state.playPrevious);
  const requestSeek = useIntervalStore((state) => state.requestSeek);

  const loop = useIntervalPrefsStore((state) => state.loop);
  const toggleLoop = useIntervalPrefsStore((state) => state.toggleLoop);
  const [openMenu, setOpenMenu] = useState<"playlist" | "volume" | null>(null);

  const hasTrack = Boolean(item?.url);
  const canSeek = hasTrack && hasSeekableDuration(duration);
  const noPrevious = currentIndex <= 0;
  const noNext = currentIndex < 0 || currentIndex >= playlist.length - 1;
  const title = item?.title || (item ? "Untitled track" : "Nothing playing");
  const artist = item ? item.author || "Unknown artist" : "Queue empty";

  const skipBy = (delta: number) => {
    const target = skipSeekTarget(playedSeconds, duration, delta);
    if (target !== null) requestSeek(target);
  };

  return (
    <footer
      data-slot="player-rail"
      aria-label="Music player"
      className="flex h-[52px] shrink-0 items-center gap-1.5 border-t border-border bg-card px-2 sm:gap-2 sm:px-3 lg:gap-3"
    >
      <TrackArtwork item={item} />

      <div className="min-w-0 flex-1 sm:w-[132px] sm:flex-none lg:w-[190px] xl:w-[260px] 2xl:w-[320px]">
        <p
          className="truncate text-[0.71875rem] leading-[1.25] font-semibold text-foreground"
          title={title}
        >
          {title}
        </p>
        <p
          role={error ? "alert" : undefined}
          className={cn(
            "mt-0.5 truncate text-[10px] leading-[1.25]",
            error ? "text-destructive" : "text-content-secondary",
          )}
          title={error ?? artist}
        >
          {error ?? artist}
        </p>
      </div>

      <div
        className="flex shrink-0 items-center gap-0.5 sm:gap-1"
        role="group"
        aria-label="Playback controls"
      >
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Play previous track"
          title="Play previous track"
          disabled={noPrevious}
          onClick={playPrevious}
          className={cn(railButtonClassName, "hidden sm:inline-flex")}
        >
          <SkipBack className="size-3.5" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Skip back 10 seconds"
          title="Skip back 10 seconds"
          disabled={!canSeek}
          onClick={() => skipBy(-SKIP_STEP_SECONDS)}
          className={cn(railButtonClassName, "hidden sm:inline-flex")}
        >
          <Rewind className="size-3.5" />
        </Button>
        <Button
          type="button"
          size="icon"
          aria-label={playing ? "Pause" : "Play"}
          title={playing ? "Pause" : "Play"}
          disabled={!hasTrack}
          onClick={togglePlay}
          className="size-8 rounded-full shadow-sm"
        >
          {playing ? (
            <Pause className="size-4 fill-current" />
          ) : (
            <Play className="size-4 fill-current" />
          )}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Skip forward 10 seconds"
          title="Skip forward 10 seconds"
          disabled={!canSeek}
          onClick={() => skipBy(SKIP_STEP_SECONDS)}
          className={cn(railButtonClassName, "hidden sm:inline-flex")}
        >
          <FastForward className="size-3.5" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Play next track"
          title="Play next track"
          disabled={noNext}
          onClick={playNext}
          className={cn(railButtonClassName, "hidden sm:inline-flex")}
        >
          <SkipForward className="size-3.5" />
        </Button>
      </div>

      <PlaybackSeekBar variant="dock" />

      <div className="flex shrink-0 items-center gap-0.5 lg:gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={loop ? "Disable loop" : "Loop track"}
          title={loop ? "Disable loop" : "Loop track"}
          aria-pressed={loop}
          onClick={toggleLoop}
          className={cn(
            railButtonClassName,
            "hidden md:inline-flex",
            loop && "bg-accent text-primary",
          )}
        >
          <Repeat2 className="size-3.5" />
        </Button>
        <span className="hidden md:inline-flex">
          <VolumeControl
            disabled={!hasTrack}
            open={openMenu === "volume"}
            onOpenChange={(nextOpen) =>
              setOpenMenu(nextOpen ? "volume" : null)
            }
          />
        </span>
        <PlaylistMenuButton
          playlist={playlist}
          open={openMenu === "playlist"}
          onOpenChange={(nextOpen) =>
            setOpenMenu(nextOpen ? "playlist" : null)
          }
        />
      </div>
    </footer>
  );
};
