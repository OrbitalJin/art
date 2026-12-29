import { useLayoutEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  FastForward,
  Music,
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
import { useAppearanceStore } from "@/lib/store/use-appearance-store";
import { useIntervalPrefsStore } from "@/lib/store/use-interval-prefs-store";
import { useIntervalStore } from "@/lib/store/use-interval-store";
import { cn, getYoutubeThumbnail } from "@/lib/utils";

const railButtonClassName =
  "size-7 shrink-0 rounded-md text-content-secondary hover:bg-accent hover:text-accent-foreground";

const TrackArtwork: React.FC<{ item: { url: string; title?: string } | null }> = ({
  item,
}) => {
  const thumbnailUrl = getYoutubeThumbnail(item?.url || "");

  return (
    <span className="relative flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted text-muted-foreground">
      {thumbnailUrl ? (
        <img
          src={thumbnailUrl}
          alt=""
          draggable={false}
          className="size-full object-cover"
        />
      ) : (
        <span className="text-xs">Album art</span>
      )}
    </span>
  );
};

const VolumeControl: React.FC<{
  disabled: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  side?: "top" | "bottom";
  sideOffset?: number;
}> = ({
  disabled,
  open,
  onOpenChange,
  side = "top",
  sideOffset = 20,
}) => {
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
        side={side}
        sideOffset={sideOffset}
        className="w-auto min-w-0 gap-0 rounded-xl border border-border bg-popover p-0 text-popover-foreground shadow-lg ring-0"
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
            className="size-6 shrink-0 rounded-md text-content-secondary hover:bg-accent hover:text-foreground"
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
          <span className="min-w-8 text-right font-mono text-xs leading-none text-muted-foreground tabular-nums">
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
      data-corner-obstacle
      aria-label="Music player"
      className="flex h-[52px] shrink-0 items-center gap-1.5 border-t border-border bg-card px-2 sm:gap-2 sm:px-3 lg:gap-3"
    >
      <TrackArtwork item={item} />

      <div className="min-w-0 flex-1 sm:w-[132px] sm:flex-none lg:w-[190px] xl:w-[260px] 2xl:w-[320px]">
        <p
          className="truncate text-sm leading-[1.25] font-semibold text-foreground"
          title={title}
        >
          {title}
        </p>
        <p
          role={error ? "alert" : undefined}
          className={cn(
            "mt-0.5 truncate text-xs leading-[1.25]",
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
          className="size-8 rounded-lg shadow-sm"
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

/**
 * The compact player shown in the top bar's floating music button. It mirrors
 * the footer rail's transport so playback stays reachable from any page.
 */
export const FloatingPlayerPanel: React.FC = () => {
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
    <div className="flex w-[344px] max-w-[calc(100vw-1rem)] flex-col gap-2 p-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <TrackArtwork item={item} />

        <div className="min-w-0 flex-1">
          <p
            className="truncate text-sm leading-[1.25] font-semibold text-foreground"
            title={title}
          >
            {title}
          </p>
          <p
            role={error ? "alert" : undefined}
            className={cn(
              "mt-0.5 truncate text-xs leading-[1.25]",
              error ? "text-destructive" : "text-content-secondary",
            )}
            title={error ?? artist}
          >
            {error ?? artist}
          </p>
        </div>

        <PlaylistMenuButton
          playlist={playlist}
          open={openMenu === "playlist"}
          onOpenChange={(nextOpen) =>
            setOpenMenu(nextOpen ? "playlist" : null)
          }
          side="bottom"
          sideOffset={8}
        />
      </div>

      <PlaybackSeekBar />

      <div className="flex items-center justify-between gap-1">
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
            loop && "bg-accent text-primary",
          )}
        >
          <Repeat2 className="size-3.5" />
        </Button>

        <div
          className="flex shrink-0 items-center gap-0.5"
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
            className={railButtonClassName}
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
            className={railButtonClassName}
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
            className="size-8 rounded-lg shadow-sm"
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
            className={railButtonClassName}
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
            className={railButtonClassName}
          >
            <SkipForward className="size-3.5" />
          </Button>
        </div>

        <VolumeControl
          disabled={!hasTrack}
          open={openMenu === "volume"}
          onOpenChange={(nextOpen) => setOpenMenu(nextOpen ? "volume" : null)}
          side="bottom"
          sideOffset={8}
        />
      </div>
    </div>
  );
};

const floatingPlayerPopoverClassName =
  "w-auto min-w-0 gap-0 overflow-hidden rounded-xl border border-border bg-popover p-0 text-popover-foreground shadow-lg ring-0";

const topBarPlayerButtonClassName = cn(
  "pointer-events-auto flex size-[1.875rem] shrink-0 items-center justify-center rounded-md",
  "text-content-secondary outline-none transition-colors",
  "hover:bg-accent hover:text-accent-foreground",
  "focus-visible:ring-2 focus-visible:ring-ring/50",
  "aria-expanded:bg-accent aria-expanded:text-accent-foreground",
);

const pillPlayerButtonClassName = cn(
  "pointer-events-auto flex h-7 w-[9.5rem] shrink-0 items-center gap-1.5 rounded-lg",
  "border border-border bg-muted/60 px-1.5 pr-2",
  "text-content-secondary outline-none transition-colors",
  "hover:bg-accent hover:text-accent-foreground",
  "focus-visible:ring-2 focus-visible:ring-ring/50",
  "aria-expanded:bg-accent aria-expanded:text-accent-foreground",
);

const cornerPlayerButtonClassName = cn(
  "pointer-events-auto flex size-11 items-center justify-center",
  "rounded-xl border border-border bg-card shadow-lg shadow-black/30",
  "outline-none transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-ring/50 active:scale-95",
);

const PlayerPopover: React.FC<{
  trigger: React.ReactNode;
  triggerClassName: string;
  side?: "top" | "bottom";
  sideOffset?: number;
}> = ({ trigger, triggerClassName, side = "bottom", sideOffset = 6 }) => (
  <Popover>
    <PopoverTrigger
      render={
        <button
          type="button"
          aria-label="Music player"
          title="Music player"
          className={triggerClassName}
        />
      }
    >
      {trigger}
    </PopoverTrigger>
    <PopoverContent
      align="end"
      side={side}
      sideOffset={sideOffset}
      className={floatingPlayerPopoverClassName}
    >
      <FloatingPlayerPanel />
    </PopoverContent>
  </Popover>
);

const PlayerPillContent: React.FC = () => {
  const item = useCurrentItem();
  const playing = useIntervalStore((state) => state.playing);
  const thumbnailUrl = getYoutubeThumbnail(item?.url || "");
  const title = item?.title || (item ? "Untitled track" : "Music");

  return (
    <>
      <span className="flex size-5 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted text-content-secondary">
        {thumbnailUrl ? (
          <img
            src={thumbnailUrl}
            alt=""
            draggable={false}
            className="size-full object-cover"
          />
        ) : (
          <Music strokeWidth={1.75} className="size-3" />
        )}
      </span>
      <span className="min-w-0 flex-1 truncate text-xs leading-none font-medium text-foreground">
        {title}
      </span>
      <span
        aria-hidden
        className={cn(
          "flex h-2.5 shrink-0 items-end gap-[1.5px]",
          playing ? "text-primary" : "text-content-tertiary",
        )}
      >
        <span
          className={cn(
            "w-0.5 rounded-sm bg-current",
            playing ? "h-2.5 animate-pulse" : "h-1.5",
          )}
        />
        <span
          className={cn(
            "w-0.5 rounded-sm bg-current",
            playing
              ? "h-2 animate-pulse [animation-delay:150ms]"
              : "h-2.5",
          )}
        />
        <span
          className={cn(
            "w-0.5 rounded-sm bg-current",
            playing
              ? "h-1.5 animate-pulse [animation-delay:300ms]"
              : "h-2",
          )}
        />
      </span>
    </>
  );
};

const PlayerCornerContent: React.FC = () => {
  const item = useCurrentItem();
  const thumbnailUrl = getYoutubeThumbnail(item?.url || "");

  if (!thumbnailUrl) {
    return <Music strokeWidth={1.75} className="size-4 text-content-secondary" />;
  }

  return (
    <>
      <span className="relative flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted ring-1 ring-foreground/10">
        <img
          src={thumbnailUrl}
          alt=""
          draggable={false}
          className="size-full object-cover"
        />
      </span>
      <span
        aria-hidden
        className="absolute -right-0.5 -bottom-0.5 flex size-4 items-center justify-center rounded-md bg-foreground text-background shadow-sm"
      >
        <Play className="size-2 fill-current" />
      </span>
    </>
  );
};

/**
 * The top bar's music control, rendered as either the compact icon or the
 * now-playing pill. The corner placement renders in Layout instead.
 */
export const FloatingPlayerTopBar: React.FC = () => {
  const placement = useAppearanceStore(
    (state) => state.floatingPlayerPlacement,
  );
  const playing = useIntervalStore((state) => state.playing);

  if (placement === "icon") {
    return (
      <PlayerPopover
        triggerClassName={cn(
          topBarPlayerButtonClassName,
          playing && "text-primary",
        )}
        trigger={
          <Music
            strokeWidth={1.75}
            className={cn("size-3.5", playing && "animate-pulse")}
          />
        }
      />
    );
  }

  if (placement === "pill") {
    return (
      <PlayerPopover
        triggerClassName={pillPlayerButtonClassName}
        trigger={<PlayerPillContent />}
      />
    );
  }

  return null;
};

/**
 * The bottom-right placement: a floating button anchored to the page's main
 * pane. It hides on Interval (which already owns the full player rail) and
 * lifts itself above any marked bottom-right obstacle (e.g. editor toolbar).
 */
export const FloatingPlayerCorner: React.FC = () => {
  const placement = useAppearanceStore(
    (state) => state.floatingPlayerPlacement,
  );
  const { pathname } = useLocation();
  const cornerRef = useRef<HTMLDivElement>(null);
  const onInterval =
    pathname === "/interval" || pathname.startsWith("/interval/");
  const visible = placement === "corner" && !onInterval;

  useLayoutEffect(() => {
    if (!visible) return;
    const corner = cornerRef.current;
    if (!corner) return;

    let frame = 0;
    const BASE_BOTTOM = 18;
    const GAP = 10;

    const update = () => {
      frame = 0;
      corner.style.bottom = `${BASE_BOTTOM}px`;

      const parent = corner.offsetParent;
      const parentRect =
        parent instanceof HTMLElement
          ? parent.getBoundingClientRect()
          : {
              top: 0,
              bottom: window.innerHeight,
              height: window.innerHeight,
            };
      const parentBottom = parentRect.bottom;
      const cornerRect = corner.getBoundingClientRect();
      let bottom = BASE_BOTTOM;

      for (const obstacle of document.querySelectorAll<HTMLElement>(
        "[data-corner-obstacle]",
      )) {
        const rect = obstacle.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) continue;
        const overlapsX =
          rect.left < cornerRect.right + GAP &&
          rect.right > cornerRect.left - GAP;
        if (!overlapsX) continue;
        bottom = Math.max(bottom, parentBottom - rect.top + GAP);
      }

      const maxBottom = Math.max(
        BASE_BOTTOM,
        parentRect.height - cornerRect.height - 12,
      );
      corner.style.bottom = `${Math.min(bottom, maxBottom)}px`;
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("resize", schedule);
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("resize", schedule);
      observer.disconnect();
    };
  }, [visible, pathname]);

  if (!visible) return null;

  return (
    <div
      ref={cornerRef}
      className="pointer-events-none absolute right-[18px] bottom-[18px] z-40"
    >
      <PlayerPopover
        triggerClassName={cornerPlayerButtonClassName}
        trigger={<PlayerCornerContent />}
        side="top"
        sideOffset={10}
      />
    </div>
  );
};
