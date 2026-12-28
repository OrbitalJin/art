import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { GripVertical } from "lucide-react";
import { PageFrame } from "@/layout/frame";
import { LayoutMenu } from "@/components/interval/layout-menu";
import { Memo } from "@/components/interval/memo";
import { MiniPlayer, QueuePeek } from "@/components/interval/queue";
import { FullscreenTimer, Timer } from "@/components/interval/timer";
import { Button } from "@/components/ui/button";
import { useMediaQuery } from "@/hooks/use-media-query";
import {
  applyPreset,
  INTERVAL_DESKTOP_QUERY,
  MAX_TIMER_WIDTH,
  MIN_TIMER_WIDTH,
  presetOf,
  swapTimerSide,
  type IntervalPreset,
} from "@/lib/interval/layout";
import { useIntervalPrefsStore } from "@/lib/store/use-interval-prefs-store";
import { useIntervalStore } from "@/lib/store/use-interval-store";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { cn } from "@/lib/utils";

type PaneId = "timer" | "memo";

// Keep the memo page wide enough to read even when the timer column is
// dragged out to its limit while the window is narrow.
const MIN_MEMO_WIDTH = 300;

const countWords = (html: string) => {
  const text = html
    .replace(/<[^>]*>/g, " ")
    .replace(/&[a-zA-Z#0-9]+;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text ? text.split(" ").length : 0;
};

const PaneGrip: React.FC<{
  label: string;
  onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onClick: () => void;
}> = ({ label, onPointerDown, onClick }) => (
  <button
    type="button"
    draggable={false}
    aria-label={`Swap ${label} pane`}
    title={`Drag to swap panes · ${label}`}
    onPointerDown={onPointerDown}
    onClick={onClick}
    className="flex size-5 shrink-0 cursor-grab touch-none items-center justify-center rounded-[5px] bg-muted text-foreground outline-hidden hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50 active:cursor-grabbing"
  >
    <GripVertical className="size-3.5" />
  </button>
);

const ArrangeBar: React.FC<{ onDone: () => void }> = ({ onDone }) => (
  <div className="flex h-8 shrink-0 items-center gap-2.5 border-b border-border bg-card pr-2.5 pl-3.5">
    <span className="inline-flex shrink-0 items-center gap-1.5 text-[10.5px] font-medium tracking-[-0.005em] whitespace-nowrap text-foreground">
      <span aria-hidden="true" className="size-1.5 rounded-full bg-primary" />
      Arranging layout
    </span>
    <span className="min-w-0 flex-1 truncate text-[9.5px] text-muted-foreground">
      Drag a grip to swap panes · drag the seam to resize
    </span>
    <Button
      type="button"
      size="sm"
      onClick={onDone}
      className="h-[21px] rounded-[5px] px-2 text-[9px] font-medium"
    >
      Done
    </Button>
  </div>
);

const MemoPane: React.FC<{
  leading?: ReactNode;
  layoutMenu?: ReactNode;
  compact?: boolean;
}> = ({ leading, layoutMenu, compact = false }) => {
  const memoContent = useIntervalStore((state) => state.memoContent);
  const words = useMemo(() => countWords(memoContent), [memoContent]);
  const saved = words
    ? `Saved · ${words} ${words === 1 ? "word" : "words"}`
    : "Saved";

  return (
    <div
      className={cn(
        "flex h-full min-h-0 min-w-0 flex-col bg-background",
        compact ? "px-5 py-3" : "px-8 pt-3.5 pb-2.5",
      )}
    >
      <div className="mx-auto flex h-full min-h-0 w-full max-w-[640px] flex-col">
        <div className="flex h-6 shrink-0 items-center gap-1.5">
          {leading}
          <span className="shrink-0 text-[11px] font-medium text-muted-foreground">
            Memo
          </span>
          <span className="ml-auto flex shrink-0 items-center gap-1.5">
            <span className="font-mono text-[9.5px] text-muted-foreground tabular-nums">
              {saved}
            </span>
            {layoutMenu}
          </span>
        </div>
        <Memo className="mt-3.5" />
      </div>
    </div>
  );
};

const IntervalContent = () => {
  const fullscreen = useIntervalPrefsStore((state) => state.fullscreen);
  const intervalState = useUIStateStore((state) => state.intervalState);
  const setIntervalState = useUIStateStore((state) => state.setIntervalState);
  const isDesktop = useMediaQuery(INTERVAL_DESKTOP_QUERY);

  const { side, half, timerWidth } = intervalState;
  const preset = useMemo(() => presetOf(intervalState), [intervalState]);

  const [arranging, setArranging] = useState(false);
  const [layoutOpen, setLayoutOpen] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [resizing, setResizing] = useState(false);
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const [draggingPane, setDraggingPane] = useState<PaneId | null>(null);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const ghostRef = useRef<HTMLDivElement | null>(null);
  const resizePointerRef = useRef<{
    pointerId: number;
    startX: number;
    moved: boolean;
  } | null>(null);
  const dragCleanupRef = useRef<(() => void) | null>(null);
  const suppressGripClickRef = useRef(false);

  const effectiveWidth = dragWidth ?? timerWidth;
  const equalColumns = half && dragWidth === null;
  const firstIsTimer = side === "left";

  const toggleSide = useCallback(() => {
    const current = useUIStateStore.getState().intervalState;
    setIntervalState({ side: swapTimerSide(current).side });
  }, [setIntervalState]);

  const handleSelectPreset = useCallback(
    (next: IntervalPreset) => {
      const current = useUIStateStore.getState().intervalState;
      setIntervalState(applyPreset(current, next));
    },
    [setIntervalState],
  );

  const widthFromPointer = (clientX: number) => {
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return timerWidth;
    const px = clientX - rect.left;
    const raw = side === "left" ? px : rect.width - px;
    const maxWidth = Math.min(
      MAX_TIMER_WIDTH,
      Math.max(MIN_TIMER_WIDTH, rect.width - MIN_MEMO_WIDTH),
    );
    return Math.round(Math.min(maxWidth, Math.max(MIN_TIMER_WIDTH, raw)));
  };

  const handleResizeStart = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    resizePointerRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      moved: false,
    };
    setResizing(true);
  };

  const handleResizeMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const pointer = resizePointerRef.current;
    if (!pointer || pointer.pointerId !== event.pointerId) return;
    if (!pointer.moved && Math.abs(event.clientX - pointer.startX) < 2) return;
    pointer.moved = true;
    setDragWidth(widthFromPointer(event.clientX));
  };

  const finishResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    const pointer = resizePointerRef.current;
    if (!pointer || pointer.pointerId !== event.pointerId) return;
    resizePointerRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (pointer.moved) {
      setIntervalState({
        half: false,
        timerWidth: widthFromPointer(event.clientX),
      });
    }
    setDragWidth(null);
    setResizing(false);
  };

  const cancelResize = () => {
    resizePointerRef.current = null;
    setDragWidth(null);
    setResizing(false);
  };

  const handleResizeKeyDown = (
    event: ReactKeyboardEvent<HTMLDivElement>,
  ) => {
    const step = event.shiftKey ? 24 : 8;
    const rect = boardRef.current?.getBoundingClientRect();
    const base =
      half && rect ? rect.width / 2 : timerWidth;
    let next: number | null = null;

    if (event.key === "ArrowLeft") {
      next = base + (side === "left" ? -step : step);
    } else if (event.key === "ArrowRight") {
      next = base + (side === "left" ? step : -step);
    } else if (event.key === "Home") {
      next = MIN_TIMER_WIDTH;
    } else if (event.key === "End") {
      next = MAX_TIMER_WIDTH;
    }

    if (next === null) return;
    event.preventDefault();
    const maxWidth = rect
      ? Math.min(
          MAX_TIMER_WIDTH,
          Math.max(MIN_TIMER_WIDTH, rect.width - MIN_MEMO_WIDTH),
        )
      : MAX_TIMER_WIDTH;
    setIntervalState({
      half: false,
      timerWidth: Math.round(
        Math.min(maxWidth, Math.max(MIN_TIMER_WIDTH, next)),
      ),
    });
  };

  const startPaneDrag = (
    pane: PaneId,
    event: ReactPointerEvent<HTMLButtonElement>,
  ) => {
    if (event.button !== 0 || !arranging) return;
    event.preventDefault();

    const startX = event.clientX;
    const startY = event.clientY;
    let moved = false;

    const placeGhost = (x: number, y: number) => {
      const ghost = ghostRef.current;
      if (!ghost) return;
      ghost.style.left = `${x}px`;
      ghost.style.top = `${y}px`;
    };

    placeGhost(startX, startY);
    setDraggingPane(pane);

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      dragCleanupRef.current = null;
      setDraggingPane(null);
    };

    const onMove = (moveEvent: PointerEvent) => {
      if (
        !moved &&
        Math.hypot(
          moveEvent.clientX - startX,
          moveEvent.clientY - startY,
        ) > 6
      ) {
        moved = true;
      }
      if (moved) placeGhost(moveEvent.clientX, moveEvent.clientY);
    };

    const onUp = (upEvent: PointerEvent) => {
      cleanup();

      suppressGripClickRef.current = true;
      window.setTimeout(() => {
        suppressGripClickRef.current = false;
      }, 0);

      if (!moved) {
        toggleSide();
        return;
      }

      const bounds = boardRef.current?.getBoundingClientRect();
      if (
        !bounds ||
        upEvent.clientX < bounds.left ||
        upEvent.clientX > bounds.right
      ) {
        return;
      }

      const dropSide = upEvent.clientX < bounds.left + bounds.width / 2
        ? "left"
        : "right";
      const paneSide =
        pane === "timer" ? side : side === "left" ? "right" : "left";

      if (dropSide !== paneSide) toggleSide();
    };

    const onCancel = () => cleanup();

    dragCleanupRef.current = cleanup;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
  };

  const handleGripClick = () => {
    if (suppressGripClickRef.current) {
      suppressGripClickRef.current = false;
      return;
    }
    toggleSide();
  };

  useEffect(
    () => () => {
      dragCleanupRef.current?.();
    },
    [],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (layoutOpen) return;
      if (queueOpen) {
        setQueueOpen(false);
        return;
      }
      if (arranging) setArranging(false);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [arranging, layoutOpen, queueOpen]);

  const closeArrange = () => {
    setArranging(false);
    setLayoutOpen(false);
  };

  const openQueue = () => {
    setLayoutOpen(false);
    setQueueOpen(true);
  };

  const layoutMenu = isDesktop ? (
    <LayoutMenu
      open={layoutOpen}
      onOpenChange={(open) => {
        if (open) setQueueOpen(false);
        setLayoutOpen(open);
      }}
      preset={preset}
      onSelectPreset={handleSelectPreset}
      arranging={arranging}
      onArrangeChange={setArranging}
    />
  ) : null;

  const timerFooter = <MiniPlayer onOpenQueue={openQueue} queueOpen={queueOpen} />;

  const timerPane = (
    <section
      key="timer"
      aria-label="Timer"
      className={cn(
        "relative flex min-h-0 min-w-0 flex-col overflow-hidden bg-background",
        arranging &&
          "outline-1 outline-dashed outline-ring/50 outline-offset-[-5px]",
      )}
    >
      <Timer
        footer={timerFooter}
        leading={
          arranging ? (
            <PaneGrip
              label="Timer"
              onPointerDown={(event) => startPaneDrag("timer", event)}
              onClick={handleGripClick}
            />
          ) : undefined
        }
      />
    </section>
  );

  const memoPane = (
    <section
      key="memo"
      aria-label="Memo"
      className={cn(
        "relative min-h-0 min-w-0 overflow-hidden bg-background",
        arranging &&
          "outline-1 outline-dashed outline-ring/50 outline-offset-[-5px]",
      )}
    >
      <MemoPane
        leading={
          arranging ? (
            <PaneGrip
              label="Memo"
              onPointerDown={(event) => startPaneDrag("memo", event)}
              onClick={handleGripClick}
            />
          ) : undefined
        }
        layoutMenu={layoutMenu}
        compact={!isDesktop}
      />
    </section>
  );

  const handle = (
    <div
      key="seam"
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize timer and memo"
      aria-valuemin={MIN_TIMER_WIDTH}
      aria-valuemax={MAX_TIMER_WIDTH}
      aria-valuenow={Math.round(effectiveWidth)}
      aria-valuetext={equalColumns ? "Equal columns" : undefined}
      tabIndex={0}
      onPointerDown={handleResizeStart}
      onPointerMove={handleResizeMove}
      onPointerUp={finishResize}
      onPointerCancel={cancelResize}
      onKeyDown={handleResizeKeyDown}
      className={cn(
        "group relative z-10 w-px cursor-col-resize touch-none bg-border outline-none select-none after:absolute after:inset-y-0 after:-right-2 after:-left-2 after:content-[''] focus-visible:bg-primary focus-visible:ring-2 focus-visible:ring-ring/50",
        resizing && "bg-primary",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute top-1/2 left-1/2 h-8 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100",
          (arranging || resizing) && "opacity-100",
        )}
      />
    </div>
  );

  return (
    <PageFrame>
      <div className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        {fullscreen ? (
          <FullscreenTimer />
        ) : (
          <>
            {isDesktop && arranging ? (
              <ArrangeBar onDone={closeArrange} />
            ) : null}

            <div className="relative flex min-h-0 min-w-0 flex-1 overflow-hidden">
              {isDesktop ? (
                <div
                  ref={boardRef}
                  className="grid min-h-0 min-w-0 flex-1"
                  style={{
                    gridTemplateColumns: equalColumns
                      ? "minmax(0, 1fr) 1px minmax(0, 1fr)"
                      : side === "left"
                        ? `minmax(0, ${effectiveWidth}px) 1px minmax(0, 1fr)`
                        : `minmax(0, 1fr) 1px minmax(0, ${effectiveWidth}px)`,
                  }}
                >
                  {firstIsTimer ? timerPane : memoPane}
                  {handle}
                  {firstIsTimer ? memoPane : timerPane}
                </div>
              ) : (
                <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                  <section
                    aria-label="Timer"
                    className="shrink-0 border-b border-border bg-background"
                  >
                    <Timer
                      compact
                      footer={
                        <MiniPlayer
                          onOpenQueue={openQueue}
                          queueOpen={queueOpen}
                        />
                      }
                    />
                  </section>
                  <section
                    aria-label="Memo"
                    className="min-h-0 flex-1 bg-background"
                  >
                    <MemoPane compact />
                  </section>
                </div>
              )}

              {queueOpen ? (
                <>
                  <button
                    type="button"
                    aria-label="Close queue"
                    onClick={() => setQueueOpen(false)}
                    className="absolute inset-0 z-20 cursor-default"
                  />
                  <QueuePeek
                    onClose={() => setQueueOpen(false)}
                    className="absolute top-3 right-3 bottom-3 z-30"
                  />
                </>
              ) : null}
            </div>

            <div
              ref={ghostRef}
              aria-hidden="true"
              className={cn(
                "pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 rounded-lg border border-border bg-popover px-2.5 py-1 text-[10.5px] font-medium text-popover-foreground shadow-lg",
                !draggingPane && "hidden",
              )}
            >
              {draggingPane === "timer" ? "Timer" : "Memo"}
            </div>
          </>
        )}
      </div>
    </PageFrame>
  );
};

// The provider lives above the routes (see App.tsx) but that running session
// survives navigation; this page only renders the timer's view.
export const Interval = () => <IntervalContent />;
