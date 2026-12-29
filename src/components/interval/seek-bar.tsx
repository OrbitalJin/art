import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { useCurrentItem } from "@/hooks/use-playlist";
import {
  clampSeekTime,
  formatPlaybackTime,
  hasSeekableDuration,
  seekTargetForKey,
  seekTargetFromFraction,
} from "@/lib/interval/seek";
import { useIntervalStore } from "@/lib/store/use-interval-store";
import { cn } from "@/lib/utils";

interface PlaybackSeekBarProps {
  variant?: "dialog" | "dock";
}

/**
 * Interactive progress timeline shared by the queue dialog and the footer
 * player. Pointer capture keeps a drag alive outside the bar; all math and
 * clamping live in `lib/interval/seek`.
 */
export const PlaybackSeekBar: React.FC<PlaybackSeekBarProps> = ({
  variant = "dialog",
}) => {
  const item = useCurrentItem();
  const playedSeconds = useIntervalStore((state) => state.playedSeconds);
  const duration = useIntervalStore((state) => state.duration);
  const requestSeek = useIntervalStore((state) => state.requestSeek);
  const draggingPointerRef = useRef<number | null>(null);

  const dock = variant === "dock";
  const canSeek = Boolean(item?.url) && hasSeekableDuration(duration);
  const current = clampSeekTime(playedSeconds, duration) ?? 0;
  const progress = duration > 0 ? Math.min(100, Math.max(0, (current / duration) * 100)) : 0;
  const remaining = formatPlaybackTime(Math.max(0, duration - current));

  const seekAtClientX = (clientX: number, rect: DOMRect) => {
    if (rect.width <= 0) return;
    const target = seekTargetFromFraction((clientX - rect.left) / rect.width, duration);
    if (target !== null) requestSeek(target);
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !canSeek) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    draggingPointerRef.current = event.pointerId;
    event.currentTarget.focus();
    seekAtClientX(event.clientX, event.currentTarget.getBoundingClientRect());
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (draggingPointerRef.current !== event.pointerId) return;
    seekAtClientX(event.clientX, event.currentTarget.getBoundingClientRect());
  };

  const finishPointer = (event: PointerEvent<HTMLDivElement>) => {
    if (draggingPointerRef.current !== event.pointerId) return;
    draggingPointerRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!canSeek) return;
    const target = seekTargetForKey(
      event.key,
      playedSeconds,
      duration,
      event.shiftKey,
    );
    if (target === null) return;
    event.preventDefault();
    requestSeek(target);
  };

  return (
    <div className={cn(dock ? "flex min-w-0 flex-1 items-center gap-2" : "w-full")}>
      {dock ? (
        <span className="hidden shrink-0 font-mono text-[9px] leading-none text-muted-foreground tabular-nums md:inline-block">
          {formatPlaybackTime(playedSeconds)}
        </span>
      ) : null}

      <div
        role="slider"
        aria-label="Playback progress"
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(current)}
        aria-valuetext={`${formatPlaybackTime(current)} of ${formatPlaybackTime(duration)}`}
        aria-disabled={!canSeek || undefined}
        tabIndex={canSeek ? 0 : -1}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishPointer}
        onPointerCancel={finishPointer}
        onLostPointerCapture={() => {
          draggingPointerRef.current = null;
        }}
        onKeyDown={handleKeyDown}
        className={cn(
          "group/seek relative flex touch-none items-center outline-hidden select-none",
          canSeek ? "cursor-pointer" : "cursor-default",
          dock ? "h-4 min-w-0 flex-1" : "mt-[4px] h-3 w-full",
          "focus-visible:ring-2 focus-visible:ring-ring/50",
        )}
      >
        <div
          className={cn(
            "relative w-full overflow-hidden rounded-full bg-muted",
            dock ? "h-[3px]" : "h-[2px]",
          )}
        >
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-primary"
            style={{ width: `${progress}%` }}
          />
        </div>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary ring-2 ring-background"
          style={{ left: `${progress}%` }}
        />
      </div>

      {dock ? (
        <span className="hidden shrink-0 font-mono text-[9px] leading-none text-muted-foreground tabular-nums md:inline-block">
          −{remaining}
        </span>
      ) : (
        <div className="mt-[2px] flex items-center justify-between font-mono text-[0.5625rem] text-muted-foreground tabular-nums">
          <span>{formatPlaybackTime(playedSeconds)}</span>
          <span>{formatPlaybackTime(duration)}</span>
        </div>
      )}
    </div>
  );
};
