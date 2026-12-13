import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import type {
  GroupImperativeHandle,
  Layout,
  LayoutChangedMeta,
} from "react-resizable-panels";
import { LayoutSwitch } from "@/components/interval/layout-switch";
import { Memo } from "@/components/interval/memo";
import { Player } from "@/components/interval/player";
import { Playlist } from "@/components/interval/playlist";
import { Timer } from "@/components/interval/timer";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { IntervalContextProvider } from "@/contexts/interval-context";
import { useMediaQuery } from "@/hooks/use-media-query";
import { arrange, DEFAULT_LAYOUTS } from "@/lib/interval/layout";
import { useIntervalStore } from "@/lib/store/use-interval-store";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { cn } from "@/lib/utils";

// The gutter is the separator itself: 8px wide, transparent, tinted on hover.
// Padding on the outer group gives the bento its 4px frame.
const HANDLE = cn(
  "w-2 shrink-0 bg-transparent outline-none transition-colors duration-150",
  "hover:bg-primary/10 focus-visible:bg-primary/15 focus-visible:ring-1 focus-visible:ring-ring",
  "aria-[orientation=horizontal]:h-2 aria-[orientation=horizontal]:w-full",
);

const TILE =
  "h-full overflow-hidden rounded-xl border border-border/50 bg-card/50 shadow-sm";
const MEMO_TILE = cn(TILE, "focus-within:border-primary/50");

const IntervalContent = () => {
  const fullscreen = useIntervalStore((state) => state.fullscreen);
  const setFullscreen = useIntervalStore((state) => state.setFullscreen);

  const main = useUIStateStore((state) => state.intervalState?.main ?? "clock");
  const edge = useUIStateStore((state) => state.intervalState?.edge ?? "left");
  const outerLayouts = useUIStateStore(
    (state) => state.intervalState?.outer ?? DEFAULT_LAYOUTS.outer,
  );
  const innerLayouts = useUIStateStore(
    (state) => state.intervalState?.inner ?? DEFAULT_LAYOUTS.inner,
  );
  const setIntervalState = useUIStateStore((state) => state.setIntervalState);

  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const bento = isDesktop && !fullscreen;

  const outerRef = useRef<GroupImperativeHandle | null>(null);
  const innerRef = useRef<GroupImperativeHandle | null>(null);

  const arrangement = arrange(main, edge);
  const outerLayout =
    outerLayouts[arrangement.orientation] ??
    DEFAULT_LAYOUTS.outer[arrangement.orientation];
  const innerLayout =
    innerLayouts[arrangement.sideOrientation] ??
    DEFAULT_LAYOUTS.inner[arrangement.sideOrientation];

  // The store hydrates asynchronously from a Tauri file, so a layout saved
  // before mount arrives as `defaultLayout` and one that arrives later is
  // pushed in here — no remount, which would tear down the memo editor.
  const restored = useRef(false);
  useEffect(() => {
    if (!bento || restored.current) return;
    if (!useUIStateStore.persist.hasHydrated()) return;
    outerRef.current?.setLayout(outerLayout);
    innerRef.current?.setLayout(innerLayout);
    restored.current = true;
  }, [bento, outerLayout, innerLayout]);

  // Flipping a group's orientation keeps its current sizes and ignores the new
  // `defaultLayout`, so a clock moved from an edge to the top would inherit the
  // other axis's split. Re-apply the layout saved for the new orientation.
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

  const clockPanel = (
    <div className={TILE}>
      <Timer setFullscreen={setFullscreen} />
    </div>
  );

  const memoPanel = (
    <div className={MEMO_TILE}>
      <Memo className="h-full overflow-y-auto" />
    </div>
  );

  const bigPanel = (
    <ResizablePanel key="main" id="main" minSize={arrangement.minSize.main}>
      {arrangement.big === "clock" ? clockPanel : memoPanel}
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
        <ResizablePanel id="player" minSize={arrangement.minSize.player}>
          <div className={cn(TILE, "flex flex-col")}>
            <Player variant="default" />
            <div className="min-h-0 flex-1">
              <Playlist />
            </div>
          </div>
        </ResizablePanel>

        <ResizableHandle className={HANDLE} />

        <ResizablePanel id="other" minSize={arrangement.minSize.other}>
          {arrangement.other === "clock" ? clockPanel : memoPanel}
        </ResizablePanel>
      </ResizablePanelGroup>
    </ResizablePanel>
  );

  // Keyed array so React moves the panels when the big tile changes sides
  // instead of rebuilding them (which would remount the memo editor).
  const panels = arrangement.bigFirst
    ? [bigPanel, <ResizableHandle key="divider" className={HANDLE} />, sideGroup]
    : [sideGroup, <ResizableHandle key="divider" className={HANDLE} />, bigPanel];

  return (
    <div className="group/page relative flex h-full flex-1 flex-col">
      {fullscreen ? (
        <Timer fullscreen setFullscreen={setFullscreen} />
      ) : isDesktop ? (
        <ResizablePanelGroup
          id="interval"
          orientation={arrangement.orientation}
          defaultLayout={outerLayout}
          onLayoutChanged={saveOuter}
          groupRef={outerRef}
          className="bg-secondary/20 p-1"
        >
          {panels}
        </ResizablePanelGroup>
      ) : (
        <div className="grid h-full flex-1 grid-cols-1 grid-rows-2 gap-2 p-1">
          {clockPanel}
          {memoPanel}
        </div>
      )}

      {bento && (
        <LayoutSwitch
          main={main}
          edge={edge}
          onMainChange={(next) => setIntervalState({ main: next })}
          onEdgeChange={(next) => setIntervalState({ edge: next })}
          className={cn(
            // Top centre: the top-right corner belongs to the window chrome.
            "absolute left-1/2 top-2 z-30 -translate-x-1/2",
            "pointer-events-none opacity-0 transition-opacity duration-200",
            "group-hover/page:pointer-events-auto group-hover/page:opacity-100",
            "focus-within:pointer-events-auto focus-within:opacity-100",
          )}
        />
      )}
    </div>
  );
};

export const Interval = () => (
  <IntervalContextProvider>
    <IntervalContent />
  </IntervalContextProvider>
);
