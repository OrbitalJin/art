import { useIntervalStore } from "@/lib/store/use-interval-store";
import { usePlaylist } from "@/hooks/use-playlist";
import { isYoutubeUrl } from "@/hooks/use-audio-metadata";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AudioLines, Ellipsis, Link2, ListX, Play, Plus, X } from "lucide-react";
import { memo, useState } from "react";
import { cn } from "@/lib/utils";

const iconButtonClassName = cn(
  "size-6 shrink-0 rounded-md text-content-secondary",
  "hover:bg-accent hover:text-foreground",
);

const QueueMenu: React.FC<{ hasTracks: boolean }> = ({ hasTracks }) => {
  const clearPlaylist = useIntervalStore((state) => state.clearPlaylist);
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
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
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align="end"
          sideOffset={4}
          className="min-w-36 rounded-lg border border-border bg-popover p-1 shadow-none"
        >
          <DropdownMenuItem
            variant="destructive"
            disabled={!hasTracks}
            onClick={() => setConfirmOpen(true)}
            className="text-xs"
          >
            <ListX className="size-3.5" />
            Clear queue
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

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

const Equalizer: React.FC = () => (
  <span
    aria-hidden
    className="flex h-2.5 w-3 shrink-0 items-end justify-center gap-0.5"
  >
    <span className="h-1.5 w-0.5 rounded-full bg-primary" />
    <span className="h-2.5 w-0.5 rounded-full bg-primary" />
    <span className="h-2 w-0.5 rounded-full bg-primary" />
  </span>
);

const QueueEmpty: React.FC = () => (
  <div className="flex flex-col items-center gap-1.5 px-4 py-7 text-center">
    <AudioLines
      strokeWidth={1.5}
      className="size-4 text-content-tertiary"
    />
    <p className="text-2xs font-medium text-content-secondary">
      Queue is empty
    </p>
    <p className="text-3xs text-content-tertiary">
      Use + above to add a YouTube link
    </p>
  </div>
);

interface ItemActionProps {
  label: string;
  destructive?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

const ItemAction: React.FC<ItemActionProps> = ({
  label,
  destructive = false,
  onClick,
  children,
}) => {
  const actionClassName = cn(
    "size-6 shrink-0 rounded-md text-content-secondary",
    destructive
      ? "hover:bg-destructive/10 hover:text-destructive"
      : "hover:bg-background/40 hover:text-foreground",
  );

  return (
    <Button
      type="button"
      size="icon"
      variant="ghost"
      className={actionClassName}
      onClick={onClick}
      aria-label={label}
      title={label}
    >
      {children}
    </Button>
  );
};

interface PlaylistItemProps {
  item: { url: string; title: string; author: string };
  index: number;
  isActive: boolean;
  isPlaying: boolean;
  onPlay: (index: number) => void;
  onRemove: (index: number) => void;
}

const PlaylistItem = memo<PlaylistItemProps>(
  ({ item, index, isActive, isPlaying, onPlay, onRemove }) => {
    const title = item.title || "Untitled";

    return (
      <div className="group relative flex h-9 items-center gap-2.5 px-4 transition-colors duration-150 hover:bg-accent focus-within:bg-accent">
        <span
          aria-hidden
          className={cn(
            "w-4 shrink-0 font-mono text-3xs font-medium tabular-nums",
            isActive ? "text-primary" : "text-content-tertiary",
          )}
        >
          {String(index + 1).padStart(2, "0")}
        </span>

        <p
          className={cn(
            "min-w-0 flex-1 truncate text-xs leading-4",
            isActive
              ? "font-medium text-foreground"
              : "text-content-primary",
          )}
          title={title}
        >
          {title}
        </p>

        <span
          className="w-16 shrink-0 truncate text-right text-2xs leading-4 text-content-secondary"
          title={item.author || undefined}
        >
          {item.author}
        </span>

        <span className="flex w-3 shrink-0 justify-center">
          {isActive && <Equalizer />}
        </span>

        <div
          className={cn(
            "pointer-events-none absolute inset-y-0 right-0 flex items-center gap-0.5 bg-accent pr-4 pl-6",
            "opacity-0 transition-opacity group-hover:pointer-events-auto group-hover:opacity-100",
            "group-focus-within:pointer-events-auto group-focus-within:opacity-100",
          )}
        >
          {!isPlaying && (
            <ItemAction label="Play track" onClick={() => onPlay(index)}>
              <Play className="size-3 fill-current" />
            </ItemAction>
          )}

          <ItemAction
            label="Remove track"
            destructive
            onClick={() => onRemove(index)}
          >
            <X className="size-3" />
          </ItemAction>
        </div>
      </div>
    );
  },
);

export const Playlist = () => {
  const playing = useIntervalStore((state) => state.playing);
  const currentIndex = useIntervalStore((state) => state.currentIndex);
  const playlist = usePlaylist();

  const removeFromPlaylist = useIntervalStore(
    (state) => state.removeFromPlaylist,
  );
  const playAt = useIntervalStore((state) => state.playAt);
  const addToPlaylist = useIntervalStore((state) => state.addToPlaylist);

  const [adding, setAdding] = useState(false);
  const [value, setValue] = useState("");

  const hasTracks = playlist.length > 0;
  const trimmed = value.trim();

  const closeAdd = () => {
    setAdding(false);
    setValue("");
  };

  const handleAdd = () => {
    if (!trimmed) return;
    addToPlaylist(trimmed);
    if (isYoutubeUrl(trimmed)) closeAdd();
  };

  return (
    <div className="flex h-full min-h-0 flex-col border-t border-border bg-background">
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-border/60 pr-2 pl-4">
        <div className="flex items-baseline gap-1.5">
          <span className="text-xs font-semibold leading-4 text-foreground">
            Queue
          </span>
          <span className="font-mono text-3xs font-medium tabular-nums text-content-secondary">
            {playlist.length}
          </span>
        </div>

        <div className="flex items-center gap-0.5">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={adding ? "Close add track" : "Add track"}
            aria-expanded={adding}
            title={adding ? "Close add track" : "Add track"}
            onClick={() => (adding ? closeAdd() : setAdding(true))}
            className={iconButtonClassName}
          >
            <Plus
              className={cn(
                "size-3.5 transition-transform duration-150",
                adding && "rotate-45",
              )}
            />
          </Button>

          <QueueMenu hasTracks={hasTracks} />
        </div>
      </div>

      {adding && (
        <div className="flex shrink-0 items-center gap-2 border-b border-border/60 px-4 py-2">
          <Link2 className="size-3.5 shrink-0 text-content-secondary" />
          <Input
            autoFocus
            placeholder="Paste a YouTube link..."
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") handleAdd();
              if (event.key === "Escape") closeAdd();
            }}
            className="h-6 min-w-0 flex-1 border-0 bg-transparent px-0 text-xs placeholder:text-content-tertiary focus-visible:ring-0 md:text-xs"
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!trimmed}
            onClick={handleAdd}
            className="h-6 shrink-0 rounded-md px-2 text-2xs text-content-secondary hover:text-foreground"
          >
            Add
          </Button>
        </div>
      )}

      <ScrollArea className="min-h-0 flex-1">
        {hasTracks ? (
          <div className="divide-y divide-border/60">
            {playlist.map((item, index) => (
              <PlaylistItem
                key={item.url}
                item={item}
                index={index}
                isActive={currentIndex === index}
                isPlaying={playing && currentIndex === index}
                onPlay={playAt}
                onRemove={removeFromPlaylist}
              />
            ))}
          </div>
        ) : (
          <QueueEmpty />
        )}
      </ScrollArea>
    </div>
  );
};
