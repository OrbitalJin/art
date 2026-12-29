import { useRef, useState, type FormEvent } from "react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { Check, Link2, ListMusic, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { isYoutubeUrl } from "@/hooks/use-audio-metadata";
import type { PlaylistItem } from "@/hooks/use-playlist";
import { shortcutKeys } from "@/lib/shortcuts";
import { useIntervalStore } from "@/lib/store/use-interval-store";
import { cn, getYoutubeThumbnail } from "@/lib/utils";

/**
 * The footer rail's playlist button and its dropdown: the full playlist,
 * inline add-by-link, play, and remove. No dialog, no duplicate transport.
 */
export const PlaylistMenuButton: React.FC<{
  playlist: PlaylistItem[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}> = ({ playlist, open, onOpenChange }) => {
  const [value, setValue] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  const currentIndex = useIntervalStore((state) => state.currentIndex);
  const addToPlaylist = useIntervalStore((state) => state.addToPlaylist);
  const removeFromPlaylist = useIntervalStore(
    (state) => state.removeFromPlaylist,
  );
  const playAt = useIntervalStore((state) => state.playAt);

  useHotkey(
    shortcutKeys("playlistMenu"),
    () => onOpenChange(!open),
    { ignoreInputs: false },
  );

  const handleAdd = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) return;
    addToPlaylist(trimmed);
    if (isYoutubeUrl(trimmed)) {
      setValue("");
      inputRef.current?.focus();
    }
  };

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Open playlist"
            title="Open playlist"
            className="relative size-7 rounded-md bg-accent text-primary hover:bg-accent hover:text-primary"
          />
        }
      >
        <ListMusic className="size-3.5" />
        {playlist.length > 0 ? (
          <span className="absolute -top-1 -right-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-primary px-0.5 font-mono text-[8px] leading-none font-semibold text-primary-foreground ring-2 ring-card tabular-nums">
            {playlist.length}
          </span>
        ) : null}
      </PopoverTrigger>

      <PopoverContent
        align="end"
        side="top"
        sideOffset={20}
        className="w-[360px] max-w-[calc(100vw-1rem)] gap-0 rounded-xl border border-border bg-popover p-2 text-popover-foreground shadow-lg ring-0"
      >
        <div className="flex h-7 items-center justify-between px-1.5">
          <span className="flex items-baseline gap-1.5 text-[11px] font-semibold text-foreground">
            Playlist
            <span className="font-mono text-[9px] font-normal text-content-tertiary tabular-nums">
              {playlist.length}
            </span>
          </span>
          <kbd className="inline-flex h-4 items-center rounded-sm border border-border bg-muted px-1 font-mono text-[8px] text-muted-foreground">
            Esc
          </kbd>
        </div>

        <div className="mt-1 flex max-h-[264px] flex-col gap-0.5 overflow-y-auto">
          {playlist.length > 0 ? (
            playlist.map((entry, index) => {
              const entryTitle = entry.title || "Untitled";
              const current = index === currentIndex;
              const thumbnailUrl = getYoutubeThumbnail(entry.url);

              return (
                <div
                  key={entry.url}
                  className={cn(
                    "group/row flex min-w-0 shrink-0 items-center gap-1 rounded-lg p-1 transition-colors",
                    current
                      ? "bg-accent"
                      : "hover:bg-accent focus-within:bg-accent",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => {
                      playAt(index);
                      onOpenChange(false);
                    }}
                    aria-current={current ? "true" : undefined}
                    className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md px-0.5 py-0.5 text-left outline-hidden focus-visible:ring-2 focus-visible:ring-ring/50"
                    title={`Play ${entryTitle}`}
                  >
                    <span className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted text-muted-foreground">
                      {thumbnailUrl ? (
                        <img
                          src={thumbnailUrl}
                          alt=""
                          draggable={false}
                          className="size-full object-cover"
                        />
                      ) : (
                        <ListMusic className="size-4" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block truncate text-[0.71875rem] leading-[1.3] font-medium",
                          current
                            ? "text-foreground"
                            : "text-foreground group-hover/row:text-accent-foreground group-focus-within/row:text-accent-foreground",
                        )}
                      >
                        {entryTitle}
                      </span>
                      <span
                        className={cn(
                          "mt-1 block truncate text-[10px] leading-[1.2]",
                          current
                            ? "text-content-secondary"
                            : "text-content-secondary group-hover/row:text-accent-foreground group-focus-within/row:text-accent-foreground",
                        )}
                      >
                        {entry.author || "Unknown artist"}
                      </span>
                    </span>
                  </button>
                  {current ? (
                    <Check className="size-3.5 shrink-0 text-primary" />
                  ) : null}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${entryTitle}`}
                    title="Remove track"
                    onClick={() => removeFromPlaylist(index)}
                    className="size-6 shrink-0 rounded-md text-content-secondary opacity-100 group-hover/row:opacity-100 hover:bg-destructive/10 hover:text-destructive focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring/50 md:opacity-0 md:group-focus-within/row:opacity-100"
                  >
                    <X className="size-3" />
                  </Button>
                </div>
              );
            })
          ) : (
            <div className="flex flex-col items-center justify-center gap-1 rounded-lg px-4 py-6 text-center">
              <ListMusic className="size-4 text-content-tertiary" />
              <span className="text-[11px] text-content-secondary">
                Your playlist is empty.
              </span>
              <span className="text-[10px] text-content-tertiary">
                Paste a YouTube link below to add a track.
              </span>
            </div>
          )}
        </div>

        <div className="my-1.5 h-px bg-border" />

        <form
          onSubmit={handleAdd}
          className="flex h-8 shrink-0 items-center gap-2 rounded-md px-1.5 transition-colors focus-within:bg-accent"
        >
          <Link2 className="size-3.5 shrink-0 text-content-secondary" />
          <Input
            ref={inputRef}
            autoFocus
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder="Paste a YouTube link"
            aria-label="Add a YouTube link"
            className="h-full min-w-0 flex-1 rounded-none border-0 bg-transparent px-0 py-0 text-[11px] text-foreground placeholder:text-content-secondary focus-visible:border-0 focus-visible:ring-0 md:text-[11px]"
          />
          <Button
            type="submit"
            variant="ghost"
            size="icon"
            aria-label="Add track"
            title="Add track"
            disabled={!value.trim()}
            className={cn(
              "size-6 shrink-0 rounded-md hover:bg-background/60",
              value.trim() ? "text-primary" : "text-content-secondary",
            )}
          >
            <Plus className="size-3.5" />
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  );
};
