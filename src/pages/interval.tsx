import { useCallback, useLayoutEffect, useRef } from "react";
import { PageFrame } from "@/layout/frame";
import type {
  GroupImperativeHandle,
  Layout,
  LayoutChangedMeta,
} from "react-resizable-panels";
import { GripVertical } from "lucide-react";
import { Memo } from "@/components/interval/memo";
import { Player } from "@/components/interval/player";
import { Playlist } from "@/components/interval/playlist";
import { Timer } from "@/components/interval/timer";
import { Button } from "@/components/ui/button";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { useIntervalLayoutDnd } from "@/hooks/use-interval-layout-dnd";
import { useMediaQuery } from "@/hooks/use-media-query";
import {
  arrange,
  DEFAULT_LAYOUTS,
  dropTile,
  TILE_LABEL,
  type DropTarget,
  type Edge,
  type Tile,
} from "@/lib/interval/layout";
import { useIntervalPrefsStore } from "@/lib/store/use-interval-prefs-store";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import {
  useIntervalTimer,
  type SessionVariant,
} from "@/contexts/interval-context";
import { cn } from "@/lib/utils";

// The gutter is the separator itself: 8px wide, transparent, tinted on hover.
// Padding on the outer group gives the bento its 8px frame, so the frame reads
// as the same step as the gutters.
const HANDLE = cn(
  "w-2 shrink-0 bg-transparent outline-none transition-colors duration-150",
  "hover:bg-accent focus-visible:bg-accent focus-visible:ring-1 focus-visible:ring-ring",
  "aria-[orientation=horizontal]:h-2 aria-[orientation=horizontal]:w-full",
);

const TILE =
  "h-full overflow-hidden rounded-xl border border-border bg-card";

const EDGE_ZONES: { edge: Edge; label: string; className: string }[] = [
  { edge: "left", label: "← left", className: "inset-y-2 left-2 w-14" },
  { edge: "right", label: "right →", className: "inset-y-2 right-2 w-14" },
  { edge: "top", label: "↑ top", className: "inset-x-2 top-2 h-14" },
  { edge: "bottom", label: "bottom ↓", className: "inset-x-2 bottom-2 h-14" },
];

const ZONE =
  "pointer-events-none absolute z-30 flex items-center justify-center rounded-xl border border-dashed border-primary/40 bg-primary/10 text-[11px] tracking-wide text-primary transition-colors";

const IntervalContent = () => {
  const fullscreen = useIntervalPrefsStore((state) => state.fullscreen);
  const setFullscreen = useIntervalPrefsStore((state) => state.setFullscreen);

  const big = useUIStateStore((state) => state.intervalState.big);
  const side = useUIStateStore((state) => state.intervalState.side);
  const edge = useUIStateStore((state) => state.intervalState.edge);
  const outerLayouts = useUIStateStore(
    (state) => state.intervalState.outer ?? DEFAULT_LAYOUTS.outer,
  );
  const innerLayouts = useUIStateStore(
    (state) => state.intervalState.inner ?? DEFAULT_LAYOUTS.inner,
  );
  const setIntervalState = useUIStateStore((state) => state.setIntervalState);

  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const bento = isDesktop && !fullscreen;

  const outerRef = useRef<GroupImperativeHandle | null>(null);
  const innerRef = useRef<GroupImperativeHandle | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const ghostRef = useRef<HTMLDivElement | null>(null);

  const arrangement = arrange(big, side, edge);
  const outerLayout =
    outerLayouts[arrangement.orientation] ??
    DEFAULT_LAYOUTS.outer[arrangement.orientation];
  const innerLayout =
    innerLayouts[arrangement.sideOrientation] ??
    DEFAULT_LAYOUTS.inner[arrangement.sideOrientation];

  // Flipping a group's orientation keeps its current sizes and ignores the new
  // `defaultLayout`, so a clock moved from an edge to the top would inherit the
  // other axis's split. Re-apply the layout saved for the new orientation.
  // (The saved split is present at first render — the store reads localStorage
  // synchronously — so `defaultLayout` alone covers a fresh mount.)
  const lastOrientation = useRef(arrangement.orientation);
  useLayoutEffect(() => {
    if (lastOrientation.current === arrangement.orientation) return;
    lastOrientation.current = arrangement.orientation;
    outerRef.current?.setLayout(outerLayout);
    innerRef.current?.setLayout(innerLayout);
  }, [arrangement.orientation, outerLayout, innerLayout]);

  const saveOuter = useCallback(
    (layout: Layout, meta: LayoutChangedMeta) => {
      // Window resizes are not the user's choice; persisting them would
      // overwrite the split the user picked.
      if (!meta.isUserInteraction) return;
      setIntervalState({
        outer: {
          ...outerLayouts,
          [arrangement.orientation]: meta.requestedLayout ?? layout,
        },
      });
    },
    [arrangement.orientation, outerLayouts, setIntervalState],
  );

  const saveInner = useCallback(
    (layout: Layout, meta: LayoutChangedMeta) => {
      if (!meta.isUserInteraction) return;
      setIntervalState({
        inner: {
          ...innerLayouts,
          [arrangement.sideOrientation]: meta.requestedLayout ?? layout,
        },
      });
    },
    [arrangement.sideOrientation, innerLayouts, setIntervalState],
  );

  const handleDrop = useCallback(
    (source: Tile, target: DropTarget) => {
      const next = dropTile({ big, side, edge }, source, target);
      if (next) setIntervalState(next);
    },
    [big, side, edge, setIntervalState],
  );

  const dnd = useIntervalLayoutDnd({
    containerRef,
    ghostRef,
    onDrop: handleDrop,
  });

  const tileShell = (tile: Tile) => {
    const isSwapTarget =
      dnd.target?.type === "swap" &&
      dnd.target.tile === tile &&
      dnd.dragging !== tile;

    return (
      <div
        className={cn(
          TILE,
          "group/tile relative flex flex-col",
          tile === "memo" && "focus-within:border-primary/50",
          dnd.dragging === tile && "opacity-40",
          isSwapTarget && "border-primary ring-1 ring-primary",
        )}
        data-interval-tile={tile}
      >
        {tile === "clock" && <Timer setFullscreen={setFullscreen} />}
        {tile === "memo" && <Memo className="h-full overflow-y-auto" />}
        {tile === "player" && (
          <>
            <Player variant="default" />
            <div className="min-h-0 flex-1">
              <Playlist />
            </div>
          </>
        )}

        {bento && (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={`Drag ${TILE_LABEL[tile]} to rearrange`}
            title="Drag to rearrange"
            onPointerDown={(event) => dnd.startDrag(tile, event)}
            className={cn(
              "absolute top-2 right-2 z-10 cursor-grab touch-none rounded-md text-muted-foreground",
              "opacity-0 transition-opacity group-hover/tile:opacity-70 hover:bg-accent hover:text-foreground hover:opacity-100 focus-visible:opacity-100",
              "active:cursor-grabbing",
            )}
          >
            <GripVertical className="size-3.5" />
          </Button>
        )}
      </div>
    );
  };

  const bigPanel = (
    <ResizablePanel key="main" id="main" minSize={arrangement.minSize.main}>
      {tileShell(arrangement.big)}
    </ResizablePanel>
  );

  const sideGroup = (
    <ResizablePanel key="side" id="side" minSize={arrangement.minSize.side}>
      <ResizablePanelGroup
        id="interval-side"
        orientation={arrangement.sideOrientation}
        defaultLayout={innerLayout}
        onLayoutChanged={saveInner}
        groupRef={innerRef}
      >
        <ResizablePanel id="side-0" minSize={arrangement.minSize.sideA}>
          {tileShell(arrangement.side[0])}
        </ResizablePanel>

        <ResizableHandle className={HANDLE} />

        <ResizablePanel id="side-1" minSize={arrangement.minSize.sideB}>
          {tileShell(arrangement.side[1])}
        </ResizablePanel>
      </ResizablePanelGroup>
    </ResizablePanel>
  );

  // Keyed array so React moves the panels when the big tile changes sides
  // instead of rebuilding them.
  const panels = arrangement.bigFirst
    ? [bigPanel, <ResizableHandle key="divider" className={HANDLE} />, sideGroup]
    : [sideGroup, <ResizableHandle key="divider" className={HANDLE} />, bigPanel];

  return (
    <div ref={containerRef} className="relative flex h-full flex-1 flex-col">
      {fullscreen ? (
        <Timer fullscreen setFullscreen={setFullscreen} />
      ) : isDesktop ? (
        <ResizablePanelGroup
          id="interval"
          orientation={arrangement.orientation}
          defaultLayout={outerLayout}
          onLayoutChanged={saveOuter}
          groupRef={outerRef}
          className="bg-secondary/20 p-2"
        >
          {panels}
        </ResizablePanelGroup>
      ) : (
        <div className="grid h-full flex-1 grid-cols-1 grid-rows-2 gap-2 p-2">
          {tileShell("clock")}
          {tileShell("memo")}
        </div>
      )}

      {dnd.dragging &&
        EDGE_ZONES.map(({ edge: zoneEdge, label, className }) => (
          <div
            key={zoneEdge}
            className={cn(
              ZONE,
              className,
              dnd.target?.type === "edge" &&
                dnd.target.edge === zoneEdge &&
                "border-solid bg-primary/30",
            )}
          >
            {label}
          </div>
        ))}

      <div
        ref={ghostRef}
        className={cn(
          "pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 rounded-lg border border-border/60 bg-card px-3 py-1.5 text-xs font-semibold text-foreground shadow-lg",
          !dnd.dragging && "hidden",
        )}
      >
        {dnd.dragging ? TILE_LABEL[dnd.dragging] : null}
      </div>
    </div>
  );
};

const VARIANT_LABEL: Record<SessionVariant, string> = {
  focus: "Focus",
  shortBreak: "Short break",
  longBreak: "Long break",
};

const TimerContext = () => {
  const { variant, minutes, seconds } = useIntervalTimer();
  const clock = `${minutes}:${seconds.toString().padStart(2, "0")}`;

  return (
    <span className="flex items-center gap-1.5 tabular-nums">
      <span>{VARIANT_LABEL[variant]}</span>
      <span aria-hidden className="text-muted-foreground/50">
        ·
      </span>
      <span>{clock}</span>
    </span>
  );
};

// The provider lives above the routes (see App.tsx) so a running session
// survives navigation; this page only renders the timer's view.
export const Interval = () => (
  <PageFrame title={<TimerContext />}>
    <IntervalContent />
  </PageFrame>
);
