import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  useMessageScroller,
  useMessageScrollerVisibility,
} from "@/components/ui/message-scroller";
import { useActiveMessageId } from "@/hooks/use-active-message";
import {
  attachmentsOf,
  blocksOf,
  textOf,
  type ChatUIMessage,
} from "@/lib/ai/chat/message-adapter";

interface Props {
  messages: readonly ChatUIMessage[];
}

/**
 * Tick geometry in px, matched to T3 Code's index: a short hairline, one per
 * message, with a pitch only a little taller than the tick itself. Both the
 * pitch and the tick stay small so the stack reads as texture, not controls.
 */
const DASH_W = 11;
const DASH_H = 2;
/** Pitch between ticks at full size; scales down for long threads. */
const PITCH = 10;
/** Height of each nav chevron in px; reserved on top of the tick stack. */
const CHEVRON_SIZE = 28;
const CHEVRON_BAND = CHEVRON_SIZE * 2;
/** Share of the scroll area the stack is allowed to occupy. */
const RAIL_FRACTION = 0.6;

const previewOf = (message: ChatUIMessage): string => {
  const text = (message.metadata?.displayText ?? textOf(message))
    .replace(/\s+/g, " ")
    .trim();
  if (text) return text;
  if (attachmentsOf(message)?.length) return "Attachment";
  if (blocksOf(message).length) return "Tool call";
  return "Empty message";
};

interface RailBarProps {
  position: number;
  total: number;
  rowHeight: number;
  isCurrent: boolean;
  isVisible: boolean;
  onJump: () => void;
  onHover: () => void;
  onLeave: () => void;
}

const RailBar: React.FC<RailBarProps> = ({
  position,
  total,
  rowHeight,
  isCurrent,
  isVisible,
  onJump,
  onHover,
  onLeave,
}) => {
  const buttonClassName = cn(
    "group/bar pointer-events-auto relative flex w-8 cursor-pointer items-center",
    "outline-none",
  );

  // State is carried by the tick's weight only: dim by default, a little
  // brighter once in view, brightest at the reading line. No pill, no ring —
  // anything heavier turns the index into a control strip.
  const dashClassName = cn(
    "absolute left-1 top-1/2 -translate-y-1/2 rounded-full",
    "transition-colors duration-200 ease-out motion-reduce:transition-none",
    "group-hover/bar:bg-foreground/40 group-focus-visible/bar:bg-foreground/40",
    isCurrent
      ? "bg-foreground/40"
      : isVisible
        ? "bg-foreground/20"
        : "bg-foreground/10",
  );

  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={`Jump to message ${position} of ${total}`}
      aria-current={isCurrent ? "true" : undefined}
      onClick={onJump}
      onMouseEnter={onHover}
      onMouseLeave={onLeave}
      className={buttonClassName}
      style={{ height: `${rowHeight}px` }}
    >
      <span
        aria-hidden
        className={dashClassName}
        style={{ width: `${DASH_W}px`, height: `${DASH_H}px` }}
      />
    </button>
  );
};

interface RailChevronProps {
  direction: "up" | "down";
  disabled: boolean;
  onJump: () => void;
}

/** Step to the previous/next message. Revealed while the rail is hovered. */
const RailChevron: React.FC<RailChevronProps> = ({
  direction,
  disabled,
  onJump,
}) => {
  const Icon = direction === "up" ? ChevronUp : ChevronDown;

  const className = cn(
    "pointer-events-none flex w-8 shrink-0 cursor-pointer items-center justify-start pl-0.5",
    "rounded-full text-muted-foreground outline-none select-none",
    "scale-95 opacity-0 transition-[opacity,scale,color] duration-200 ease-out",
    "motion-reduce:transition-none",
    "group-hover/rail:pointer-events-auto group-hover/rail:scale-100 group-hover/rail:opacity-100",
    "group-focus-within/rail:pointer-events-auto group-focus-within/rail:scale-100 group-focus-within/rail:opacity-100",
    "focus-visible:pointer-events-auto focus-visible:scale-100 focus-visible:opacity-100",
    "hover:text-foreground disabled:cursor-default disabled:text-muted-foreground/40",
  );

  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={direction === "up" ? "Previous message" : "Next message"}
      onClick={onJump}
      className={className}
      style={{ height: `${CHEVRON_SIZE}px` }}
    >
      <Icon className="size-3.5" />
    </button>
  );
};

interface RailTooltipProps {
  message: ChatUIMessage;
  position: number;
  total: number;
  top: number;
}

const RailTooltip: React.FC<RailTooltipProps> = ({
  message,
  position,
  total,
  top,
}) => {
  const roleLabel = message.role === "user" ? "You" : "Assistant";

  const tooltipClassName = cn(
    "pointer-events-none absolute left-full ml-3 w-56 max-w-[40vw] -translate-y-1/2",
    "rounded-lg border border-border bg-popover/95 px-3 py-2",
    "shadow-lg shadow-black/10 backdrop-blur-md",
    "animate-in fade-in slide-in-from-left-1 duration-150",
  );

  const headerClassName = cn(
    "flex items-center justify-between text-2xs font-medium tracking-wide",
    "text-muted-foreground",
  );

  const bodyClassName = cn(
    "mt-1 line-clamp-3 text-xs leading-snug text-foreground",
  );

  return (
    <div
      role="tooltip"
      className={tooltipClassName}
      style={{ top: `${top}px` }}
    >
      <p className={headerClassName}>
        <span>{roleLabel}</span>
        <span className="tabular-nums">
          {position} / {total}
        </span>
      </p>
      <p className={bodyClassName}>{previewOf(message)}</p>
    </div>
  );
};

/**
 * A quiet vertical stack of hairline ticks, one per message, hugging the left
 * edge of the chat pane. Ticks brighten as their message enters the viewport
 * and brightest at the reading line; clicking one scrolls to its message. A
 * chevron above and below the stack steps to the previous/next message and is
 * revealed while the rail is hovered or focused. Pitch scales down for long
 * threads so the stack always stays inside its slot.
 */
export const MessageRail: React.FC<Props> = ({ messages }) => {
  const { scrollToMessage } = useMessageScroller();
  const { visibleMessageIds } = useMessageScrollerVisibility();
  const activeId = useActiveMessageId();
  const railRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [hovered, setHovered] = useState<number | null>(null);

  const visible = useMemo(
    () => new Set(visibleMessageIds),
    [visibleMessageIds],
  );
  const count = messages.length;

  useEffect(() => {
    const scroller = railRef.current?.parentElement;
    if (!scroller || count === 0) return;

    const measure = () => {
      const usable =
        scroller.clientHeight * RAIL_FRACTION - CHEVRON_BAND;
      setScale(Math.min(1, Math.max(0, usable) / (count * PITCH)));
    };

    measure();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [count]);

  if (count < 2) return null;

  // One pitch per message; it shrinks for long threads so the stack stays in
  // its slot, but never to the point of stacking ticks on each other.
  const row = Math.max(DASH_H + 3, PITCH * scale);
  const hoveredMessage = hovered === null ? null : messages[hovered];
  const tooltipTop =
    hovered === null ? 0 : CHEVRON_SIZE + hovered * row + row / 2;

  // Position of the message at the reading line, used to step the chevrons.
  const activeIndex =
    activeId === null ? -1 : messages.findIndex((m) => m.id === activeId);

  const jumpTo = (index: number) => {
    const target = messages[index];
    if (target) scrollToMessage(target.id, { behavior: "smooth" });
  };

  const railClassName = cn(
    "group/rail pointer-events-none absolute left-2 z-10 hidden -translate-y-1/2",
    "flex-col items-start @[54rem]:flex",
  );

  return (
    <div
      ref={railRef}
      data-slot="message-rail"
      className={railClassName}
      style={{ top: "50%" }}
    >
      <RailChevron
        direction="up"
        disabled={activeIndex <= 0}
        onJump={() => jumpTo(activeIndex - 1)}
      />

      {messages.map((message, index) => (
        <RailBar
          key={message.id}
          position={index + 1}
          total={count}
          rowHeight={row}
          isCurrent={message.id === activeId}
          isVisible={visible.has(message.id)}
          onJump={() => scrollToMessage(message.id, { behavior: "smooth" })}
          onHover={() => setHovered(index)}
          onLeave={() =>
            setHovered((value) => (value === index ? null : value))
          }
        />
      ))}

      <RailChevron
        direction="down"
        disabled={activeIndex >= count - 1}
        onJump={() => jumpTo(activeIndex + 1)}
      />

      {hoveredMessage && hovered !== null && (
        <RailTooltip
          message={hoveredMessage}
          position={hovered + 1}
          total={count}
          top={tooltipTop}
        />
      )}
    </div>
  );
};
