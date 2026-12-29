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
}: {
  item: { url: string; title?: string } | null;
  className?: string;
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
        <span className="text-[10px]">Album art</span>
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
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden pt-3 pb-3.5 text-foreground">
      <div className="shrink-0 px-4">
      <div className="flex h-6 shrink-0 items-center gap-1">
        <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold tracking-[-0.005em]">
          <ListMusic className="size-3.5 text-muted-foreground" />
          Queue
          <span className="align-baseline font-mono text-[8px] font-normal text-muted-foreground tabular-nums">
            {playlist.length}
          </span>
        </span>
        <span className="ml-auto flex shrink-0 items-center gap-0.5">
          <QueueOptions hasTracks={playlist.length > 0} />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Add track"
            title="Add track"
            onClick={() => inputRef.current?.focus()}
            className={iconButtonClassName}
          >
            <Plus className="size-3.5" />
          </Button>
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

      <TrackArtwork
        item={item}
        className="mx-auto mt-3 aspect-square w-full max-w-[160px] rounded-[6px]"
      />

      <div className="mt-2.5 min-w-0 shrink-0">
        <p
          className="truncate text-[10.5px] leading-tight font-medium text-foreground"
          title={title}
        >
          {title}
        </p>
        <p
          className="mt-1 truncate text-[9px] leading-tight text-muted-foreground"
          title={artist}
        >
          {artist}
        </p>
      </div>

      <div
        role="progressbar"
        aria-label="Playback progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(Math.max(0, Math.min(100, progress)))}
        className="mt-2.5 h-[2px] w-full shrink-0 overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full bg-primary"
          style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
        />
      </div>
      <div className="mt-1.5 flex shrink-0 items-center justify-between font-mono text-[8px] text-muted-foreground tabular-nums">
        <span>{formatTime(playedSeconds)}</span>
        <span>{formatTime(duration)}</span>
      </div>

      <div className="mt-2.5 flex shrink-0 items-center justify-center gap-1.5">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={loop ? "Disable loop" : "Loop track"}
          title={loop ? "Disable loop" : "Loop track"}
          aria-pressed={loop}
          onClick={toggleLoop}
          className={cn(
            "size-7 rounded-full text-muted-foreground hover:bg-accent hover:text-accent-foreground",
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
          className="size-7 rounded-full text-muted-foreground hover:bg-accent hover:text-accent-foreground"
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
          className="mx-0.5 size-8 rounded-full shadow-sm"
        >
          {playing ? (
            <Pause className="size-3.5 fill-current" />
          ) : (
            <Play className="size-3.5 fill-current" />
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
          className="size-7 rounded-full text-muted-foreground hover:bg-accent hover:text-accent-foreground"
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
          className="size-7 rounded-full text-muted-foreground hover:bg-accent hover:text-accent-foreground"
        >
          {silent ? (
            <VolumeX className="size-3.5" />
          ) : (
            <Volume2 className="size-3.5" />
          )}
        </Button>
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-2 rounded-md border border-destructive/20 bg-destructive/10 px-2 py-1 text-[10px] text-destructive"
        >
          {error}
        </p>
      ) : null}
      </div>

      <div className="my-3 h-px shrink-0 bg-border" />

      <div className="flex shrink-0 items-center gap-1.5 px-4 text-[9.5px] font-medium text-muted-foreground">
        <ListMusic className="size-3" />
        Up next
        {upNext.length > 0 ? (
          <span className="ml-auto font-mono text-[8px] tabular-nums">
            {upNext.length}
          </span>
        ) : null}
      </div>

      {upNext.length > 0 ? (
        <div className="mt-1 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto">
          {upNext.map(({ entry, index }) => {
            const entryTitle = entry.title || "Untitled";
            return (
              <div
                key={entry.url}
                className="group/row mx-2 flex h-8 min-w-0 shrink-0 items-center gap-0.5 rounded-md px-2 text-foreground hover:bg-accent hover:text-accent-foreground focus-within:bg-accent focus-within:text-accent-foreground"
              >
                <button
                  type="button"
                  onClick={() => playAt(index)}
                  className="flex h-full min-w-0 flex-1 items-center gap-1.5 rounded-sm text-left outline-hidden focus-visible:ring-2 focus-visible:ring-ring/50"
                  title={`Play ${entryTitle}`}
                >
                  <span className="w-3 shrink-0 font-mono text-[7.5px] text-muted-foreground tabular-nums group-hover/row:text-accent-foreground group-focus-within/row:text-accent-foreground">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[9.5px] font-medium">
                    {entryTitle}
                  </span>
                  <span className="max-w-[34%] min-w-0 truncate text-[8.5px] text-muted-foreground group-hover/row:text-accent-foreground group-focus-within/row:text-accent-foreground">
                    {entry.author}
                  </span>
                </button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Play ${entryTitle}`}
                  title="Play track"
                  onClick={() => playAt(index)}
                  className="size-5 shrink-0 rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground group-hover/row:text-accent-foreground group-focus-within/row:text-accent-foreground"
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
                  className="size-5 shrink-0 rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive group-hover/row:text-accent-foreground group-focus-within/row:text-accent-foreground"
                >
                  <X className="size-2.5" />
                </Button>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="mx-4 mt-1.5 flex shrink-0 items-center gap-2 rounded-md border border-dashed border-border px-3 py-2 text-[9px] text-muted-foreground">
          <ListMusic className="size-3.5 shrink-0" />
          <span>
            {playlist.length === 0
              ? "Queue is empty. Paste a link below."
              : "Nothing queued after this track."}
          </span>
        </div>
      )}

      <form
        className="mt-auto flex shrink-0 items-center gap-1.5 px-4 pt-2"
        onSubmit={(event) => {
          event.preventDefault();
          handleAdd();
        }}
      >
        <div className="relative min-w-0 flex-1">
          <Link2 className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={inputRef}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder="Paste a YouTube link"
            aria-label="Add a YouTube link"
            className="h-8 w-full rounded-[6px] border border-border bg-card pr-2.5 pl-8 text-[10px] text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50 md:text-[10px]"
          />
        </div>
        {value.trim() ? (
          <Button
            type="submit"
            size="icon"
            aria-label="Add track"
            title="Add track"
            className="size-8 shrink-0 rounded-[6px]"
          >
            <Plus className="size-3.5" />
          </Button>
        ) : null}
      </form>
    </div>
  );
};
