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
import { PlayerPanel } from "@/components/interval/queue";
import { Timer } from "@/components/interval/timer";
import { useMediaQuery } from "@/hooks/use-media-query";
import {
  INTERVAL_DESKTOP_QUERY,
  layoutOf,
  MAX_CLOCK_PERCENT,
  MIN_CLOCK_PERCENT,
  clampClockPercent,
  replaceLayout,
  swapOrder,
  type PaneId,
} from "@/lib/interval/layout";
import { useIntervalPrefsStore } from "@/lib/store/use-interval-prefs-store";
import { useIntervalStore } from "@/lib/store/use-interval-store";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { cn } from "@/lib/utils";

const PANE_LABEL: Record<PaneId, string> = {
  clock: "Clock",
  memo: "Memo",
};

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
    aria-label={`Move ${label} pane`}
    title={`Drag to swap sides · click to swap · ${label}`}
    onPointerDown={onPointerDown}
    onClick={onClick}
    className="flex size-[17px] shrink-0 cursor-grab touch-none items-center justify-center rounded-[4px] bg-muted text-muted-foreground outline-hidden hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring/50 active:cursor-grabbing"
  >
    <GripVertical className="size-3" />
  </button>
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
        compact ? "px-5 py-3" : "px-6 pt-3.5 pb-3",
      )}
    >
      <div className="mx-auto flex h-full min-h-0 w-full max-w-[460px] flex-col">
        <div className="flex h-6 shrink-0 items-center gap-1.5">
          {leading}
          <span className="shrink-0 text-[10px] font-medium text-muted-foreground">
            Memo
          </span>
          <span className="ml-auto flex shrink-0 items-center gap-2">
            <span className="font-mono text-[8px] text-muted-foreground tabular-nums">
              {saved}
            </span>
            {layoutMenu}
          </span>
        </div>
        <Memo className="mt-2.5" />
      </div>
    </div>
  );
};

const IntervalContent = () => {
  const fullscreen = useIntervalPrefsStore((state) => state.fullscreen);
  const setFullscreen = useIntervalPrefsStore((state) => state.setFullscreen);
  const intervalState = useUIStateStore((state) => state.intervalState);
  const setIntervalState = useUIStateStore((state) => state.setIntervalState);
  const playerOpen = intervalState.playerOpen;
  const isDesktop = useMediaQuery(INTERVAL_DESKTOP_QUERY);

  const layout = layoutOf(intervalState);
  const { order, clockPercent } = layout;
  const preset = intervalState.preset;

  const [arranging, setArranging] = useState(false);
  const [layoutOpen, setLayoutOpen] = useState(false);
  const [resizing, setResizing] = useState(false);
  const [dragPercent, setDragPercent] = useState<number | null>(null);
  const [draggingPane, setDraggingPane] = useState<PaneId | null>(null);
  const [dropTargetPane, setDropTargetPane] = useState<PaneId | null>(null);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const ghostRef = useRef<HTMLDivElement | null>(null);
  const resizeRef = useRef<{
    pointerId: number;
    startX: number;
    moved: boolean;
    clockOnLeft: boolean;
    lastPercent: number;
    left: number;
    width: number;
  } | null>(null);
  const dragCleanupRef = useRef<(() => void) | null>(null);
  const suppressGripClickRef = useRef(false);

  const [firstPane, secondPane] = order;
  const clockOnLeft = firstPane === "clock";
  const activePercent = dragPercent ?? clockPercent;
  const firstPercent = clockOnLeft ? activePercent : 100 - activePercent;

  const updateLayout = useCallback(
    (
      updater: (current: {
        order: [PaneId, PaneId];
        clockPercent: number;
      }) => { order: [PaneId, PaneId]; clockPercent: number },
    ) => {
      const current = useUIStateStore.getState().intervalState;
      setIntervalState(replaceLayout(current, updater(layoutOf(current))));
    },
    [setIntervalState],
  );

  const handleSelectPreset = useCallback(
    (next: typeof preset) => {
      setIntervalState({ preset: next });
    },
    [setIntervalState],
  );

  const setPlayerOpen = useCallback(
    (open: boolean) => {
      setIntervalState({ playerOpen: open });
    },
    [setIntervalState],
  );

  const toggleOrder = useCallback(() => {
    const current = useUIStateStore.getState().intervalState;
    const active = layoutOf(current);
    setIntervalState(
      replaceLayout(current, { ...active, order: swapOrder(active.order) }),
    );
  }, [setIntervalState]);

  const handleResizeStart = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);

    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect) return;

    resizeRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      moved: false,
      clockOnLeft,
      lastPercent: clockPercent,
      left: rect.left,
      width: rect.width,
    };
    setResizing(true);
  };

  const handleResizeMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = resizeRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (!drag.moved && Math.abs(event.clientX - drag.startX) < 2) return;
    drag.moved = true;

    const rect = boardRef.current?.getBoundingClientRect();
    const left = rect?.left ?? drag.left;
    const width = rect?.width ?? drag.width;
    if (width <= 0) return;

    const pct = ((event.clientX - left) / width) * 100;
    const raw = drag.clockOnLeft ? pct : 100 - pct;
    const next = Math.round(clampClockPercent(raw) * 10) / 10;
    drag.lastPercent = next;
    setDragPercent(next);
  };

  const finishResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = resizeRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    resizeRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (drag.moved) {
      updateLayout((active) => ({
        ...active,
        clockPercent: drag.lastPercent,
      }));
    }
    setDragPercent(null);
    setResizing(false);
  };

  const cancelResize = () => {
    resizeRef.current = null;
    setDragPercent(null);
    setResizing(false);
  };

  const handleResizeKeyDown = (
    event: ReactKeyboardEvent<HTMLDivElement>,
  ) => {
    const step = event.shiftKey ? 5 : 2;
    let delta: number | null = null;
    if (event.key === "ArrowLeft") delta = clockOnLeft ? -step : step;
    if (event.key === "ArrowRight") delta = clockOnLeft ? step : -step;
    if (delta === null) return;

    event.preventDefault();
    const next = clampClockPercent(clockPercent + delta);
    updateLayout((active) => ({ ...active, clockPercent: next }));
  };

  const findTargetPane = (x: number, y: number, exclude: PaneId) => {
    const board = boardRef.current;
    if (!board) return null;
    const bounds = board.getBoundingClientRect();
    if (x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom) {
      return null;
    }
    for (const element of board.querySelectorAll<HTMLElement>("[data-pane]")) {
      const pane = element.dataset.pane as PaneId | undefined;
      if (!pane || pane === exclude) continue;
      const rect = element.getBoundingClientRect();
      if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
        return pane;
      }
    }
    return null;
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
      setDropTargetPane(null);
    };

    const onMove = (moveEvent: PointerEvent) => {
      if (
        !moved &&
        Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) > 6
      ) {
        moved = true;
      }
      if (!moved) return;
      placeGhost(moveEvent.clientX, moveEvent.clientY);
      setDropTargetPane(
        findTargetPane(moveEvent.clientX, moveEvent.clientY, pane),
      );
    };

    const onUp = (upEvent: PointerEvent) => {
      cleanup();
      suppressGripClickRef.current = true;
      window.setTimeout(() => {
        suppressGripClickRef.current = false;
      }, 0);

      if (!moved) {
        toggleOrder();
        return;
      }
      if (findTargetPane(upEvent.clientX, upEvent.clientY, pane)) {
        toggleOrder();
      }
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
    toggleOrder();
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
      if (arranging) setArranging(false);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [arranging, layoutOpen]);

  const layoutMenu = isDesktop ? (
    <LayoutMenu
      open={layoutOpen}
      onOpenChange={setLayoutOpen}
      preset={preset}
      onSelectPreset={handleSelectPreset}
      arranging={arranging}
      onArrangeChange={setArranging}
    />
  ) : null;

  const renderPane = (pane: PaneId) => {
    const grip = arranging ? (
      <PaneGrip
        label={PANE_LABEL[pane]}
        onPointerDown={(event) => startPaneDrag(pane, event)}
        onClick={handleGripClick}
      />
    ) : undefined;

    return (
      <section
        key={pane}
        data-pane={pane}
        aria-label={PANE_LABEL[pane]}
        className={cn(
          "relative flex min-h-0 min-w-0 flex-col overflow-hidden bg-background",
          arranging &&
            "outline-1 outline-dashed outline-ring/50 outline-offset-[-5px]",
          draggingPane === pane && "opacity-60",
          dropTargetPane === pane && "outline-2 outline-primary",
        )}
      >
        {pane === "clock" ? (
          <>
            <Timer setFullscreen={setFullscreen} />
            {arranging ? (
              <div className="absolute top-2 right-2 z-10">
                <PaneGrip
                  label={PANE_LABEL.clock}
                  onPointerDown={(event) => startPaneDrag("clock", event)}
                  onClick={handleGripClick}
                />
              </div>
            ) : null}
          </>
        ) : (
          <MemoPane leading={grip} layoutMenu={layoutMenu} />
        )}
      </section>
    );
  };

  const seam = (
    <div
      key="seam"
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize clock and memo"
      aria-valuemin={MIN_CLOCK_PERCENT}
      aria-valuemax={MAX_CLOCK_PERCENT}
      aria-valuenow={Math.round(activePercent)}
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
          "pointer-events-none absolute top-1/2 left-1/2 h-7 w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100",
          (arranging || resizing) && "opacity-100",
        )}
      />
    </div>
  );

  return (
    <PageFrame
      sidebarOpen={playerOpen}
      onSidebarOpenChange={setPlayerOpen}
      sidebar={
        fullscreen ? undefined : (
          <PlayerPanel onClose={() => setPlayerOpen(false)} />
        )
      }
    >
      <div className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        {fullscreen ? (
          <Timer fullscreen setFullscreen={setFullscreen} />
        ) : (
          <>
            {isDesktop ? (
              <div
                ref={boardRef}
                className="grid min-h-0 min-w-0 flex-1"
                style={{
                  gridTemplateColumns: `${firstPercent}fr 1px ${100 - firstPercent}fr`,
                }}
              >
                {renderPane(firstPane)}
                {seam}
                {renderPane(secondPane)}
              </div>
            ) : (
              <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                <section
                  aria-label="Clock"
                  className="h-[260px] shrink-0 border-b border-border bg-background"
                >
                  <Timer setFullscreen={setFullscreen} />
                </section>
                <section
                  aria-label="Memo"
                  className="min-h-0 flex-1 overflow-hidden bg-background"
                >
                  <MemoPane compact />
                </section>
              </div>
            )}

            <div
              ref={ghostRef}
              aria-hidden="true"
              className={cn(
                "pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 rounded-lg border border-border bg-popover px-2.5 py-1 text-[10.5px] font-medium text-popover-foreground shadow-lg",
                !draggingPane && "hidden",
              )}
            >
              {draggingPane ? PANE_LABEL[draggingPane] : null}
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
