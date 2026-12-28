import { useRef, useState } from "react";
import {
  Ellipsis,
  Link2,
  ListMusic,
  ListX,
  Music,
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
import { Progress } from "@/components/ui/progress";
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
        "relative flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted text-muted-foreground",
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
        <Music strokeWidth={1.75} className="size-3.5" />
      )}
    </span>
  );
};

export const MiniPlayer: React.FC<{
  onOpenQueue: () => void;
  queueOpen: boolean;
}> = ({ onOpenQueue, queueOpen }) => {
  const item = useCurrentItem();
  const playlist = usePlaylist();
  const playing = useIntervalStore((state) => state.playing);
  const togglePlay = useIntervalStore((state) => state.togglePlay);
  const hasTrack = Boolean(item?.url);

  const title = item?.title || "Nothing playing";
  const artist = item ? item.author || "Unknown artist" : "Queue empty";

  return (
    <div className="flex min-w-0 shrink-0 items-center gap-1.5 border-t border-border pt-2.5">
      <TrackArtwork item={item} className="size-7" />

      <div className="min-w-0 flex-1">
        <p
          className="truncate text-[10.5px] leading-tight font-medium text-foreground"
          title={title}
        >
          {title}
        </p>
        <p
          className="truncate text-[9.5px] leading-tight text-muted-foreground"
          title={artist}
        >
          {artist}
        </p>
      </div>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        disabled={!hasTrack}
        aria-label={playing ? "Pause" : "Play"}
        title={playing ? "Pause" : "Play"}
        onClick={togglePlay}
        className="size-7 rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground"
      >
        {playing ? (
          <Pause className="size-3 fill-current" />
        ) : (
          <Play className="size-3 fill-current" />
        )}
      </Button>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label={`Open queue, ${playlist.length} ${playlist.length === 1 ? "track" : "tracks"}`}
        title="Open queue"
        aria-expanded={queueOpen}
        onClick={onOpenQueue}
        className={cn(
          "h-7 gap-1 rounded-md px-1.5 text-[9px] font-normal text-muted-foreground hover:bg-accent hover:text-accent-foreground",
          queueOpen && "bg-accent text-accent-foreground",
        )}
      >
        <ListMusic className="size-3.5" />
        <span className="font-mono tabular-nums">{playlist.length}</span>
      </Button>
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
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={silent ? "Unmute" : "Mute"}
      title={silent ? "Unmute" : "Mute"}
      disabled={!hasTrack}
      onClick={toggleMute}
      className="size-6 rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground"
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
              className="size-6 rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground"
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

export const QueuePeek: React.FC<{
  onClose: () => void;
  className?: string;
}> = ({ onClose, className }) => {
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

  const [value, setValue] = useState("");

  const hasTrack = Boolean(item?.url);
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
    <aside
      className={cn(
        "flex w-[272px] max-w-[calc(100%-24px)] flex-col overflow-hidden rounded-xl border border-border bg-card text-foreground shadow-lg",
        className,
      )}
      aria-label="Queue"
    >
      <div className="flex h-[38px] shrink-0 items-center gap-1 border-b border-border pr-2 pl-3.5">
        <span className="text-xs font-semibold tracking-[-0.01em]">
          Queue
          <span className="ml-1 font-mono text-[8.5px] font-normal text-muted-foreground tabular-nums">
            {playlist.length}
          </span>
        </span>
        <span className="flex-1" />
        <QueueOptions hasTracks={playlist.length > 0} />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Add track"
          title="Add track"
          onClick={() => inputRef.current?.focus()}
          className="size-6 rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground"
        >
          <Plus className="size-3.5" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Close queue"
          title="Close queue"
          onClick={onClose}
          className="size-6 rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground"
        >
          <X className="size-3.5" />
        </Button>
      </div>

      <div className="flex shrink-0 items-center gap-2 px-3.5 pt-3">
        <TrackArtwork item={item} className="size-[34px] rounded-[7px]" />
        <div className="min-w-0 flex-1">
          <p
            className="truncate text-[11px] leading-tight font-medium text-foreground"
            title={title}
          >
            {title}
          </p>
          <p
            className="truncate text-[9.5px] leading-tight text-muted-foreground"
            title={artist}
          >
            {artist}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Play previous track"
            title="Play previous track"
            disabled={noPrevious}
            onClick={playPrevious}
            className="size-6 rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground"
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
            className="size-6 rounded-full text-primary-foreground hover:brightness-110 disabled:opacity-30"
          >
            {playing ? (
              <Pause className="size-3 fill-current" />
            ) : (
              <Play className="size-3 fill-current" />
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
            className="size-6 rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground"
          >
            <SkipForward className="size-3.5" />
          </Button>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 px-3.5 pt-2.5">
        <Progress
          value={progress}
          aria-label="Playback progress"
          className="w-auto min-w-0 flex-1 [&_[data-slot=progress-track]]:h-0.5 [&_[data-slot=progress-track]]:rounded-full"
        />
        <span className="shrink-0 font-mono text-[8.5px] text-muted-foreground tabular-nums">
          {formatTime(playedSeconds)} / {formatTime(duration)}
        </span>
      </div>

      {error ? (
        <p
          role="alert"
          className="mx-3.5 mt-2 rounded-md border border-destructive/20 bg-destructive/10 px-2 py-1 text-[10px] text-destructive"
        >
          {error}
        </p>
      ) : null}

      <div className="mx-3.5 my-2.5 h-px shrink-0 bg-border" />

      <div className="flex min-h-0 flex-1 flex-col">
        <p className="shrink-0 px-3.5 pb-1 text-[10px] font-medium text-muted-foreground">
          Up next
        </p>

        {upNext.length > 0 ? (
          <div className="min-h-0 flex-1 overflow-y-auto">
            {upNext.map(({ entry, index }) => {
              const entryTitle = entry.title || "Untitled";
              return (
                <div
                  key={entry.url}
                  className="group/row flex h-[30px] min-w-0 items-center gap-2 px-3.5 text-foreground hover:bg-accent hover:text-accent-foreground focus-within:bg-accent focus-within:text-accent-foreground"
                >
                  <button
                    type="button"
                    onClick={() => playAt(index)}
                    className="flex h-full min-w-0 flex-1 items-center gap-2 rounded-sm text-left outline-hidden focus-visible:ring-2 focus-visible:ring-ring/50"
                    title={`Play ${entryTitle}`}
                  >
                    <span className="w-4 shrink-0 font-mono text-[8.5px] text-muted-foreground tabular-nums group-hover/row:text-accent-foreground group-focus-within/row:text-accent-foreground">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="max-w-[55%] shrink-0 truncate text-[10.5px] font-medium">
                      {entryTitle}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[9.5px] text-muted-foreground group-hover/row:text-accent-foreground group-focus-within/row:text-accent-foreground">
                      {entry.author}
                    </span>
                  </button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${entryTitle}`}
                    title="Remove track"
                    onClick={() => removeFromPlaylist(index)}
                    className="size-6 shrink-0 rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive group-hover/row:text-accent-foreground group-focus-within/row:text-accent-foreground"
                  >
                    <X className="size-3" />
                  </Button>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="px-3.5 pb-2 text-[10px] text-muted-foreground">
            {playlist.length === 0
              ? "Queue is empty. Paste a link below."
              : "Nothing queued after this track."}
          </p>
        )}
      </div>

      <form
        className="mt-auto flex h-9 shrink-0 items-center gap-2 border-t border-border px-3.5"
        onSubmit={(event) => {
          event.preventDefault();
          handleAdd();
        }}
      >
        <Link2 className="size-3.5 shrink-0 text-muted-foreground" />
        <Input
          ref={inputRef}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="Paste a YouTube link…"
          aria-label="Add a YouTube link"
          className="h-8 min-w-0 flex-1 border-0 bg-transparent px-0 text-[10.5px] text-foreground placeholder:text-muted-foreground focus-visible:border-0 focus-visible:ring-0 md:text-[10.5px]"
        />
        {value.trim() ? (
          <Button
            type="submit"
            variant="ghost"
            size="sm"
            className="h-6 shrink-0 rounded-md px-2 text-[10px] text-muted-foreground hover:bg-accent hover:text-accent-foreground"
          >
            Add
          </Button>
        ) : null}
      </form>
    </aside>
  );
};
