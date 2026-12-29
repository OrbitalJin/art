import { useRef, useState } from "react";
import {
  Ellipsis,
  Link2,
  ListMusic,
  ListX,
  Pause,
  Play,
  Plus,
  Repeat2,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { useCurrentItem, usePlaylist, useProgress } from "@/hooks/use-playlist";
import { isYoutubeUrl } from "@/hooks/use-audio-metadata";
import { useIntervalPrefsStore } from "@/lib/store/use-interval-prefs-store";
import { useIntervalStore } from "@/lib/store/use-interval-store";
import { cn, getYoutubeThumbnail } from "@/lib/utils";

const formatTime = (seconds: number) => {
  if (!Number.isFinite(seconds)) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
};

const iconButtonClassName =
  "size-6 shrink-0 rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground";

const TrackArtwork = ({
  item,
  className,
  fallbackClassName,
}: {
  item: { url: string; title?: string } | null;
  className?: string;
  fallbackClassName?: string;
}) => {
  const thumbnailUrl = getYoutubeThumbnail(item?.url || "");

  return (
    <span
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-[3px] bg-muted text-muted-foreground",
        className,
      )}
    >
      {thumbnailUrl ? (
        <img
          src={thumbnailUrl}
          alt={item?.title || "Track artwork"}
          className="size-full object-cover"
        />
      ) : (
        <span className={cn("text-[10px]", fallbackClassName)}>Album art</span>
      )}
    </span>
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
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={silent ? "Unmute" : "Mute"}
      title={silent ? "Unmute" : "Mute"}
      disabled={!hasTrack}
      onClick={toggleMute}
      className={iconButtonClassName}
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

const QueueOptions: React.FC<{ hasTracks: boolean }> = ({ hasTracks }) => {
  const [open, setOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const volume = useIntervalPrefsStore((state) => state.volume);
  const muted = useIntervalPrefsStore((state) => state.muted);
  const loop = useIntervalPrefsStore((state) => state.loop);
  const toggleLoop = useIntervalPrefsStore((state) => state.toggleLoop);
  const clearPlaylist = useIntervalStore((state) => state.clearPlaylist);

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Queue options"
              title="Queue options"
              className={iconButtonClassName}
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

          <div className="h-px bg-border" />

          <button
            type="button"
            disabled={!hasTracks}
            onClick={() => {
              setOpen(false);
              setConfirmOpen(true);
            }}
            className="flex h-6 w-full items-center gap-1.5 rounded-md px-1 text-left text-xs text-destructive outline-hidden hover:bg-destructive/10 focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-40"
          >
            <ListX className="size-3.5" />
            Clear queue
          </button>
        </PopoverContent>
      </Popover>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Clear the queue?"
        description="This action cannot be undone."
        confirmLabel="Clear"
        onConfirm={() => {
          clearPlaylist();
          setConfirmOpen(false);
        }}
      />
    </>
  );
};

export const PlayerPanel: React.FC<{ onClose: () => void }> = ({
  onClose,
}) => {
  const playlist = usePlaylist();
  const item = useCurrentItem();
  const progress = useProgress();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const currentIndex = useIntervalStore((state) => state.currentIndex);
  const playing = useIntervalStore((state) => state.playing);
  const error = useIntervalStore((state) => state.error);
  const playedSeconds = useIntervalStore((state) => state.playedSeconds);
  const duration = useIntervalStore((state) => state.duration);
  const togglePlay = useIntervalStore((state) => state.togglePlay);
  const playNext = useIntervalStore((state) => state.playNext);
  const playPrevious = useIntervalStore((state) => state.playPrevious);
  const playAt = useIntervalStore((state) => state.playAt);
  const removeFromPlaylist = useIntervalStore(
    (state) => state.removeFromPlaylist,
  );
  const addToPlaylist = useIntervalStore((state) => state.addToPlaylist);

  const loop = useIntervalPrefsStore((state) => state.loop);
  const toggleLoop = useIntervalPrefsStore((state) => state.toggleLoop);
  const volume = useIntervalPrefsStore((state) => state.volume);
  const muted = useIntervalPrefsStore((state) => state.muted);
  const toggleMute = useIntervalPrefsStore((state) => state.toggleMute);

  const [value, setValue] = useState("");

  const hasTrack = Boolean(item?.url);
  const silent = muted || volume === 0;
  const noPrevious = currentIndex <= 0;
  const noNext = currentIndex < 0 || currentIndex >= playlist.length - 1;
  const upNext = playlist
    .map((entry, index) => ({ entry, index }))
    .filter(({ index }) => index !== currentIndex);
  const title = item?.title || "Nothing playing";
  const artist = item ? item.author || "Unknown artist" : "Queue empty";

  const handleAdd = () => {
    const trimmed = value.trim();
    if (!trimmed) return;
    addToPlaylist(trimmed);
    if (isYoutubeUrl(trimmed)) {
      setValue("");
      inputRef.current?.blur();
    }
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-card text-foreground">
      <div className="flex h-[2.625rem] shrink-0 items-center gap-1.5 border-b border-border bg-card pr-2 pl-3">
        <span className="flex min-w-0 items-center gap-[7px] text-xs font-semibold text-foreground">
          <ListMusic className="size-3.5 shrink-0 text-primary" />
          Queue
          <span className="ml-px font-mono text-[0.5625rem] font-normal text-content-tertiary tabular-nums">
            {playlist.length}
          </span>
        </span>
        <span className="ml-auto flex shrink-0 items-center gap-px">
          <QueueOptions hasTracks={playlist.length > 0} />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Close player"
            title="Close player"
            onClick={onClose}
            className={iconButtonClassName}
          >
            <X className="size-3.5" />
          </Button>
        </span>
      </div>

      <form
        className="flex h-[34px] shrink-0 items-center gap-2 border-b border-border bg-background pr-2 pl-3"
        onSubmit={(event) => {
          event.preventDefault();
          handleAdd();
        }}
      >
        <Link2 className="size-3 shrink-0 text-content-secondary" />
        <Input
          ref={inputRef}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="Paste a YouTube link"
          aria-label="Add a YouTube link"
          className="h-full min-w-0 flex-1 rounded-none border-0 bg-transparent px-0 py-0 text-[0.6875rem] text-foreground placeholder:text-content-secondary focus-visible:border-0 focus-visible:ring-0 md:text-[0.6875rem]"
        />
        <Button
          type="submit"
          variant="ghost"
          size="icon"
          aria-label="Add track"
          title="Add track"
          disabled={!value.trim()}
          className="size-6 shrink-0 rounded-md text-content-secondary hover:bg-accent hover:text-accent-foreground"
        >
          <Plus className="size-3.5" />
        </Button>
      </form>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {error ? (
          <p
            role="alert"
            className="mx-3 mt-3 rounded-md border border-destructive/20 bg-destructive/10 px-2.5 py-1.5 text-[10px] text-destructive"
          >
            {error}
          </p>
        ) : null}

        <div className="flex items-center gap-1.5 px-3 pt-3 pb-1 text-[0.59375rem] font-medium tracking-[0.01em] text-content-secondary">
          Up next
          {upNext.length > 0 ? (
            <span className="ml-auto font-mono text-[0.5625rem] font-normal text-content-tertiary tabular-nums">
              {upNext.length}
            </span>
          ) : null}
        </div>

        {upNext.length > 0 ? (
          <div className="flex flex-col gap-1 px-1.5">
            {upNext.map(({ entry, index }) => {
              const entryTitle = entry.title || "Untitled";
              return (
                <div
                  key={entry.url}
                  className="group/row flex h-[1.875rem] min-w-0 shrink-0 items-center gap-[7px] rounded-md px-1.5 transition-colors hover:bg-accent focus-within:bg-accent"
                >
                  <button
                    type="button"
                    onClick={() => playAt(index)}
                    className="flex h-full min-w-0 flex-1 items-center gap-[7px] rounded-md text-left outline-hidden focus-visible:ring-2 focus-visible:ring-ring/50"
                    title={`Play ${entryTitle}`}
                  >
                    <span className="w-3.5 shrink-0 font-mono text-[0.5625rem] text-content-tertiary tabular-nums group-hover/row:text-accent-foreground group-focus-within/row:text-accent-foreground">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="flex min-w-0 flex-1 items-baseline gap-1.5">
                      <span className="min-w-0 flex-1 truncate text-[0.71875rem] font-medium text-foreground group-hover/row:text-accent-foreground group-focus-within/row:text-accent-foreground">
                        {entryTitle}
                      </span>
                      <span className="max-w-12 shrink-0 truncate text-[10px] text-content-secondary group-hover/row:text-accent-foreground group-focus-within/row:text-accent-foreground">
                        {entry.author}
                      </span>
                    </span>
                  </button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Play ${entryTitle}`}
                    title="Play track"
                    onClick={() => playAt(index)}
                    className="size-5 shrink-0 rounded-md text-content-secondary hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    <Play className="size-2.5 fill-current" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${entryTitle}`}
                    title="Remove track"
                    onClick={() => removeFromPlaylist(index)}
                    className="size-5 shrink-0 rounded-md text-content-secondary hover:bg-destructive/10 hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    <X className="size-2.5" />
                  </Button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mx-3 mt-1 flex shrink-0 items-center gap-2 rounded-md border border-dashed border-border px-3 py-2 text-[10px] text-content-secondary">
            <ListMusic className="size-3.5 shrink-0" />
            <span>
              {playlist.length === 0
                ? "Queue is empty. Paste a link above."
                : "Nothing queued after this track."}
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={() => inputRef.current?.focus()}
          className="mx-1.5 mt-1 flex h-7 items-center gap-2 rounded-md px-1.5 text-2xs text-content-secondary outline-hidden transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <span className="flex size-4 items-center justify-center">
            <Plus strokeWidth={1.75} className="size-3" />
          </span>
          Add a track
        </button>
      </div>

      <div className="flex shrink-0 flex-col border-t border-border bg-background px-3 pt-2.5 pb-3">
        <div className="flex items-center gap-2.5">
          <TrackArtwork
            item={item}
            className="size-11 rounded-[6px]"
            fallbackClassName="text-[8px]"
          />
          <div className="min-w-0 flex-1">
            <p
              className="truncate text-[0.71875rem] leading-[1.3] font-semibold text-foreground"
              title={title}
            >
              {title}
            </p>
            <p
              className="mt-0.5 truncate text-[10px] leading-[1.3] text-content-secondary"
              title={artist}
            >
              {artist}
            </p>
          </div>
        </div>

        <div
          role="progressbar"
          aria-label="Playback progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(Math.max(0, Math.min(100, progress)))}
          className="mt-[9px] h-[2px] w-full overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full rounded-full bg-primary"
            style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
          />
        </div>
        <div className="mt-[5px] flex items-center justify-between font-mono text-[0.5625rem] text-muted-foreground tabular-nums">
          <span>{formatTime(playedSeconds)}</span>
          <span>{formatTime(duration)}</span>
        </div>

        <div className="mt-2 inline-flex items-center gap-1.5 self-center rounded-full border border-border bg-card p-1.5 shadow-sm">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={loop ? "Disable loop" : "Loop track"}
            title={loop ? "Disable loop" : "Loop track"}
            aria-pressed={loop}
            onClick={toggleLoop}
            className={cn(
              "size-7 rounded-full text-content-secondary hover:bg-accent hover:text-accent-foreground",
              loop && "bg-accent text-primary",
            )}
          >
            <Repeat2 className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Play previous track"
            title="Play previous track"
            disabled={noPrevious}
            onClick={playPrevious}
            className="size-7 rounded-full text-content-secondary hover:bg-accent hover:text-accent-foreground"
          >
            <SkipBack className="size-3.5" />
          </Button>
          <Button
            type="button"
            size="icon"
            aria-label={playing ? "Pause" : "Play"}
            title={playing ? "Pause" : "Play"}
            disabled={!hasTrack}
            onClick={togglePlay}
            className="size-9 rounded-full shadow-sm"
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
            aria-label="Play next track"
            title="Play next track"
            disabled={noNext}
            onClick={playNext}
            className="size-7 rounded-full text-content-secondary hover:bg-accent hover:text-accent-foreground"
          >
            <SkipForward className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={silent ? "Unmute" : "Mute"}
            title={silent ? "Unmute" : "Mute"}
            disabled={!hasTrack}
            onClick={toggleMute}
            className="size-7 rounded-full text-content-secondary hover:bg-accent hover:text-accent-foreground"
          >
            {silent ? (
              <VolumeX className="size-3.5" />
            ) : (
              <Volume2 className="size-3.5" />
            )}
          </Button>
        </div>
      </div>
    </div>
  );
};
