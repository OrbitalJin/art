import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { GripVertical, ListMusic } from "lucide-react";
import { PageFrame } from "@/layout/frame";
import { LayoutMenu } from "@/components/interval/layout-menu";
import { Memo } from "@/components/interval/memo";
import { MiniPlayer, QueuePanel } from "@/components/interval/queue";
import { FullscreenTimer, Timer } from "@/components/interval/timer";
import { Button } from "@/components/ui/button";
import { useMediaQuery } from "@/hooks/use-media-query";
import { usePlaylist } from "@/hooks/use-playlist";
import {
  fitColumnWidths,
  INTERVAL_DESKTOP_QUERY,
  layoutOf,
  MAX_COLUMN_WIDTH,
  MIN_COLUMN_WIDTH,
  movePane,
  replaceLayout,
  resizeColumns,
  type ColumnLayout,
  type ColumnWidths,
  type IntervalPreset,
  type PaneId,
} from "@/lib/interval/layout";
import { useIntervalPrefsStore } from "@/lib/store/use-interval-prefs-store";
import { useIntervalStore } from "@/lib/store/use-interval-store";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { cn } from "@/lib/utils";

const PANE_LABEL: Record<PaneId, string> = {
  timer: "Timer",
  memo: "Memo",
  queue: "Queue",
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
    title={`Drag to reorder · click to move · ${label}`}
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
  const intervalState = useUIStateStore((state) => state.intervalState);
  const setIntervalState = useUIStateStore((state) => state.setIntervalState);
  const isDesktop = useMediaQuery(INTERVAL_DESKTOP_QUERY);
  const queueLength = usePlaylist().length;

  const layout = layoutOf(intervalState);
  const { order, timerWidth, queueWidth, queueCollapsed } = layout;
  const preset = intervalState.preset;

  const [arranging, setArranging] = useState(false);
  const [layoutOpen, setLayoutOpen] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [boardWidth, setBoardWidth] = useState(0);
  const [resizing, setResizing] = useState(false);
  const [resizeDraft, setResizeDraft] = useState<ColumnWidths | null>(null);
  const [draggingPane, setDraggingPane] = useState<PaneId | null>(null);
  const [dropTargetPane, setDropTargetPane] = useState<PaneId | null>(null);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const ghostRef = useRef<HTMLDivElement | null>(null);
  const resizeRef = useRef<{
    pointerId: number;
    startX: number;
    left: PaneId;
    right: PaneId;
    start: ColumnWidths;
    visible: PaneId[];
    moved: boolean;
    last: ColumnWidths;
  } | null>(null);
  const dragCleanupRef = useRef<(() => void) | null>(null);
  const suppressGripClickRef = useRef(false);

  const visiblePanes = useMemo(
    () =>
      order.filter(
        (pane) => !(queueCollapsed && pane === "queue"),
      ),
    [order, queueCollapsed],
  );

  const fitted = fitColumnWidths(
    resizeDraft ?? { timerWidth, queueWidth },
    visiblePanes,
    boardWidth,
  );

  useEffect(() => {
    if (!isDesktop || fullscreen) return;

    const board = boardRef.current;
    if (!board) return;

    const measure = () => {
      setBoardWidth(Math.round(board.getBoundingClientRect().width));
    };
    measure();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(board);
    return () => observer.disconnect();
  }, [isDesktop, fullscreen]);

  const updateLayout = useCallback(
    (updater: (current: ColumnLayout) => ColumnLayout) => {
      const current = useUIStateStore.getState().intervalState;
      setIntervalState(replaceLayout(current, updater(layoutOf(current))));
    },
    [setIntervalState],
  );

  const handleSelectPreset = useCallback(
    (next: IntervalPreset) => {
      setIntervalState({ preset: next });
    },
    [setIntervalState],
  );

  const cyclePane = useCallback(
    (pane: PaneId) => {
      const current = useUIStateStore.getState().intervalState;
      const active = layoutOf(current);
      const visible = active.order.filter(
        (entry) => !(active.queueCollapsed && entry === "queue"),
      );
      if (visible.length < 2) return;

      const index = visible.indexOf(pane);
      if (index === -1) return;
      const nextPane = visible[(index + 1) % visible.length];
      const targetIndex = active.order.indexOf(nextPane);
      const nextOrder = movePane(active.order, pane, targetIndex);
      if (nextOrder === active.order) return;
      setIntervalState(
        replaceLayout(current, { ...active, order: nextOrder }),
      );
    },
    [setIntervalState],
  );

  const handleResizeStart = (
    left: PaneId,
    right: PaneId,
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);

    const current = layoutOf(useUIStateStore.getState().intervalState);
    const width =
      boardRef.current?.getBoundingClientRect().width ?? boardWidth;
    const start = fitColumnWidths(current, visiblePanes, width);

    resizeRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      left,
      right,
      start,
      visible: [...visiblePanes],
      moved: false,
      last: start,
    };
    setResizing(true);
  };

  const handleResizeMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = resizeRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (!drag.moved && Math.abs(event.clientX - drag.startX) < 2) return;
    drag.moved = true;

    const width =
      boardRef.current?.getBoundingClientRect().width ?? boardWidth;
    const next = resizeColumns(
      drag.start,
      drag.visible,
      drag.left,
      drag.right,
      event.clientX - drag.startX,
      width,
    );
    drag.last = next;
    setResizeDraft(next);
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
        timerWidth: drag.last.timerWidth,
        queueWidth: drag.last.queueWidth,
      }));
    }
    setResizeDraft(null);
    setResizing(false);
  };

  const cancelResize = () => {
    resizeRef.current = null;
    setResizeDraft(null);
    setResizing(false);
  };

  const handleResizeKeyDown = (
    left: PaneId,
    right: PaneId,
    event: ReactKeyboardEvent<HTMLDivElement>,
  ) => {
    const step = event.shiftKey ? 24 : 8;
    let delta: number | null = null;
    if (event.key === "ArrowLeft") delta = -step;
    if (event.key === "ArrowRight") delta = step;
    if (delta === null) return;

    event.preventDefault();
    const current = useUIStateStore.getState().intervalState;
    const active = layoutOf(current);
    const visible = active.order.filter(
      (pane) => !(active.queueCollapsed && pane === "queue"),
    );
    const width =
      boardRef.current?.getBoundingClientRect().width ?? boardWidth;
    const next = resizeColumns(
      active,
      visible,
      left,
      right,
      delta,
      width,
    );
    setIntervalState(
      replaceLayout(current, {
        ...active,
        timerWidth: next.timerWidth,
        queueWidth: next.queueWidth,
      }),
    );
  };

  const findPaneAtPoint = (x: number, y: number, exclude: PaneId) => {
    const board = boardRef.current;
    if (!board) return null;
    const bounds = board.getBoundingClientRect();
    if (x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom) {
      return null;
    }

    let nearest: PaneId | null = null;
    let nearestDistance = Number.POSITIVE_INFINITY;
    for (const element of board.querySelectorAll<HTMLElement>("[data-pane]")) {
      const pane = element.dataset.pane as PaneId | undefined;
      if (!pane) continue;
      const rect = element.getBoundingClientRect();
      if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
        return pane === exclude ? null : pane;
      }
      const distance = Math.abs(x - (rect.left + rect.right) / 2);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = pane;
      }
    }
    return nearest === exclude ? null : nearest;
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
        findPaneAtPoint(moveEvent.clientX, moveEvent.clientY, pane),
      );
    };

    const onUp = (upEvent: PointerEvent) => {
      cleanup();
      suppressGripClickRef.current = true;
      window.setTimeout(() => {
        suppressGripClickRef.current = false;
      }, 0);

      if (!moved) {
        cyclePane(pane);
        return;
      }

      const target = findPaneAtPoint(upEvent.clientX, upEvent.clientY, pane);
      if (!target) return;

      const current = useUIStateStore.getState().intervalState;
      const active = layoutOf(current);
      const targetIndex = active.order.indexOf(target);
      if (targetIndex === -1) return;
      const nextOrder = movePane(active.order, pane, targetIndex);
      if (nextOrder === active.order) return;
      setIntervalState(
        replaceLayout(current, { ...active, order: nextOrder }),
      );
    };

    const onCancel = () => cleanup();

    dragCleanupRef.current = cleanup;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
  };

  const handleGripClick = (pane: PaneId) => {
    if (suppressGripClickRef.current) {
      suppressGripClickRef.current = false;
      return;
    }
    cyclePane(pane);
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

  const openQueue = () => {
    setLayoutOpen(false);
    setQueueOpen(true);
  };

  const collapseQueue = () => {
    updateLayout((active) => ({ ...active, queueCollapsed: true }));
  };

  const expandQueue = () => {
    updateLayout((active) => ({ ...active, queueCollapsed: false }));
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

  const renderPane = (pane: PaneId) => {
    const isQueue = pane === "queue";
    const grip = arranging ? (
      <PaneGrip
        label={PANE_LABEL[pane]}
        onPointerDown={(event) => startPaneDrag(pane, event)}
        onClick={() => handleGripClick(pane)}
      />
    ) : undefined;

    return (
      <section
        data-pane={pane}
        aria-label={PANE_LABEL[pane]}
        className={cn(
          "relative flex min-h-0 min-w-0 flex-col overflow-hidden",
          isQueue ? "bg-card" : "bg-background",
          arranging &&
            "outline-1 outline-dashed outline-ring/50 outline-offset-[-5px]",
          draggingPane === pane && "opacity-60",
          dropTargetPane === pane && "outline-2 outline-primary",
        )}
      >
        {pane === "timer" ? <Timer leading={grip} /> : null}
        {pane === "memo" ? (
          <MemoPane leading={grip} layoutMenu={layoutMenu} />
        ) : null}
        {pane === "queue" ? (
          <QueuePanel leading={grip} onClose={collapseQueue} />
        ) : null}
      </section>
    );
  };

  const renderSeam = (left: PaneId, right: PaneId) => {
    const value =
      left !== "memo"
        ? left === "timer"
          ? fitted.timerWidth
          : fitted.queueWidth
        : right === "timer"
          ? fitted.timerWidth
          : fitted.queueWidth;

    return (
      <div
        key="seam"
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize columns"
        aria-valuemin={MIN_COLUMN_WIDTH}
        aria-valuemax={MAX_COLUMN_WIDTH}
        aria-valuenow={Math.round(value)}
        tabIndex={0}
        onPointerDown={(event) => handleResizeStart(left, right, event)}
        onPointerMove={handleResizeMove}
        onPointerUp={finishResize}
        onPointerCancel={cancelResize}
        onKeyDown={(event) => handleResizeKeyDown(left, right, event)}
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
  };

  const gridColumns = visiblePanes
    .map((pane) =>
      pane === "memo"
        ? "minmax(0, 1fr)"
        : `${pane === "timer" ? fitted.timerWidth : fitted.queueWidth}px`,
    )
    .join(" 1px ");

  return (
    <PageFrame>
      <div className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        {fullscreen ? (
          <FullscreenTimer />
        ) : (
          <>
            <div className="relative flex min-h-0 min-w-0 flex-1 overflow-hidden">
              {isDesktop ? (
                <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
                  <div
                    ref={boardRef}
                    className="grid min-h-0 min-w-0 flex-1"
                    style={{ gridTemplateColumns: gridColumns }}
                  >
                    {visiblePanes.map((pane, index) => (
                      <Fragment key={pane}>
                        {renderPane(pane)}
                        {index < visiblePanes.length - 1
                          ? renderSeam(pane, visiblePanes[index + 1])
                          : null}
                      </Fragment>
                    ))}
                  </div>

                  {queueCollapsed ? (
                    <aside
                      aria-label="Collapsed queue"
                      className="flex w-8 shrink-0 flex-col items-center border-l border-border bg-card py-2.5"
                    >
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label="Open queue"
                        title="Open queue"
                        onClick={expandQueue}
                        className="h-auto w-7 flex-col gap-0.5 px-0 py-1.5 text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                      >
                        <ListMusic className="size-3.5" />
                        <span className="font-mono text-[8px] tabular-nums">
                          {queueLength}
                        </span>
                      </Button>
                    </aside>
                  ) : null}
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

              {!isDesktop && queueOpen ? (
                <>
                  <button
                    type="button"
                    aria-label="Close queue"
                    onClick={() => setQueueOpen(false)}
                    className="absolute inset-0 z-20 cursor-default"
                  />
                  <QueuePanel
                    variant="peek"
                    onClose={() => setQueueOpen(false)}
                    className="absolute top-3 right-3 bottom-3 z-30 w-[272px] max-w-[calc(100%-24px)]"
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
