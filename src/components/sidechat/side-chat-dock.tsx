import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { overlayScrimClassName } from "@/components/ui/overlay";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import type { SideChatState } from "@/lib/sidechat/types";
import {
  SIDECHAT_DOCK_MIN_WIDTH,
  clampSideChatWidth,
  sideChatMaxWidth,
} from "@/lib/sidechat/width";
import { cn } from "@/lib/utils";
import { SideChatPanel } from "./side-chat-panel";

interface SideChatDockProps {
  sideChat: SideChatState;
  /** Hide without discarding (Esc, compact scrim). */
  onHide: () => void;
  /** Discard the aside (the X button). */
  onClose: () => void;
  onSend: (text: string) => boolean;
  onStop: () => void;
}

const viewportWidth = (): number =>
  typeof window === "undefined" ? 1024 : window.innerWidth;

/**
 * The reusable right-hand side-chat dock: an in-flow resizable column at lg
 * and up, or an overlay drawer below lg. The width is shared across targets
 * and persisted independently of chat state; visibility and the transcript
 * stay transient in SideChatProvider.
 */
export const SideChatDock: React.FC<SideChatDockProps> = ({
  sideChat,
  onHide,
  onClose,
  onSend,
  onStop,
}) => {
  const storedWidth = useUIStateStore((state) => state.sideChatState.dockWidth);
  const setSideChatState = useUIStateStore((state) => state.setSideChatState);
  const [windowWidth, setWindowWidth] = useState(viewportWidth);
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const [resizing, setResizing] = useState(false);
  const resizeRef = useRef<{
    pointerId: number;
    startX: number;
    startWidth: number;
    lastWidth: number;
    moved: boolean;
  } | null>(null);

  const maxWidth = sideChatMaxWidth(windowWidth);
  const minWidth = Math.min(SIDECHAT_DOCK_MIN_WIDTH, maxWidth);
  const width =
    dragWidth ?? clampSideChatWidth(storedWidth, windowWidth);
  const target = sideChat.target;

  useEffect(() => {
    const onResize = () => setWindowWidth(viewportWidth());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Esc hides the dock without discarding the aside. Dialogs keep their Esc.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key !== "Escape" ||
        event.defaultPrevented ||
        event.isComposing
      ) {
        return;
      }
      if (
        event.target instanceof Element &&
        event.target.closest('[role="dialog"], [role="alertdialog"]')
      ) {
        return;
      }
      event.preventDefault();
      onHide();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onHide]);

  const handleResizeStart = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    resizeRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startWidth: width,
      lastWidth: width,
      moved: false,
    };
    setResizing(true);
  };

  const handleResizeMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = resizeRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (!drag.moved && Math.abs(event.clientX - drag.startX) < 2) return;
    drag.moved = true;
    const next = clampSideChatWidth(
      drag.startWidth + (drag.startX - event.clientX),
      windowWidth,
    );
    drag.lastWidth = next;
    setDragWidth(next);
  };

  const finishResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = resizeRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    resizeRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (drag.moved) {
      setSideChatState({ dockWidth: drag.lastWidth });
    }
    setDragWidth(null);
    setResizing(false);
  };

  const cancelResize = () => {
    resizeRef.current = null;
    setDragWidth(null);
    setResizing(false);
  };

  const handleResizeKeyDown = (
    event: ReactKeyboardEvent<HTMLDivElement>,
  ) => {
    const step = event.shiftKey ? 32 : 8;
    let delta: number | null = null;
    if (event.key === "ArrowLeft") delta = step;
    if (event.key === "ArrowRight") delta = -step;
    if (event.key === "Home") delta = minWidth - width;
    if (event.key === "End") delta = maxWidth - width;
    if (delta === null) return;

    event.preventDefault();
    const next = clampSideChatWidth(width + delta, windowWidth);
    if (next !== width) setSideChatState({ dockWidth: next });
  };

  const dockStyle = {
    "--sidechat-width": `${width}px`,
  } as CSSProperties;

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onHide}
        className={cn(
          "fixed inset-0 z-40 lg:hidden",
          overlayScrimClassName,
        )}
      />
      <aside
        aria-label={`${target.title} side chat`}
        data-slot="side-chat-dock"
        style={dockStyle}
        className={cn(
          "flex min-h-0 flex-col overflow-hidden border-l border-border bg-background lg:border-l-0",
          // Below lg: an overlay drawer.
          "fixed inset-y-0 right-0 z-50 w-[85%] shadow-2xl",
          // At lg and up: an in-flow right column owned by the page.
          "lg:relative lg:inset-auto lg:right-auto lg:z-auto lg:h-full lg:w-[var(--sidechat-width)] lg:shrink-0 lg:shadow-none",
        )}
      >
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label={`Resize ${target.title}`}
          aria-valuemin={minWidth}
          aria-valuemax={maxWidth}
          aria-valuenow={Math.round(width)}
          tabIndex={0}
          onPointerDown={handleResizeStart}
          onPointerMove={handleResizeMove}
          onPointerUp={finishResize}
          onPointerCancel={cancelResize}
          onKeyDown={handleResizeKeyDown}
          className={cn(
            "group absolute inset-y-0 left-0 z-10 hidden w-px cursor-col-resize touch-none bg-border outline-none select-none after:absolute after:inset-y-0 after:-right-2 after:-left-2 after:content-[''] focus-visible:bg-primary focus-visible:ring-2 focus-visible:ring-ring/50 lg:block",
            resizing && "bg-primary",
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute top-1/2 left-1/2 h-7 w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100",
              resizing && "opacity-100",
            )}
          />
        </div>

        <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
          <SideChatPanel
            key={sideChat.chat.id}
            sideChat={sideChat}
            target={target}
            onClose={onClose}
            onSend={onSend}
            onStop={onStop}
          />
        </div>
      </aside>
    </>
  );
};
