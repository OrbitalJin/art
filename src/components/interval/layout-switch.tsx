import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Clock,
  StickyNote,
} from "lucide-react";
import { usePointerNearEdge } from "@/hooks/use-pointer-near-edge";
import type { Edge, Main } from "@/lib/interval/layout";
import { cn } from "@/lib/utils";

const MAIN_TILES: { value: Main; label: string; Icon: typeof Clock }[] = [
  { value: "clock", label: "Clock", Icon: Clock },
  { value: "memo", label: "Memo", Icon: StickyNote },
];

const EDGES: { value: Edge; label: string; Icon: typeof ArrowLeft }[] = [
  { value: "left", label: "left", Icon: ArrowLeft },
  { value: "right", label: "right", Icon: ArrowRight },
  { value: "top", label: "top", Icon: ArrowUp },
  { value: "bottom", label: "bottom", Icon: ArrowDown },
];

const buttonClassName = (active: boolean) =>
  cn(
    "relative flex size-[30px] items-center justify-center rounded-[6px] outline-none transition-colors",
    "focus-visible:ring-2 focus-visible:ring-ring/50",
    active
      ? "bg-accent text-foreground"
      : "text-muted-foreground/60 hover:bg-accent hover:text-foreground",
  );

interface Props {
  main: Main;
  edge: Edge;
  onMainChange: (main: Main) => void;
  onEdgeChange: (edge: Edge) => void;
}

/**
 * Arrangement picker for the interval bento: which tile takes the big slot and
 * which edge it sits on. A strip like the context rail — it floats over the
 * page and only appears when the pointer comes to the left edge.
 */
export const LayoutSwitch: React.FC<Props> = ({
  main,
  edge,
  onMainChange,
  onEdgeChange,
}) => {
  const revealed = usePointerNearEdge({ region: "left", width: 72 });

  const stripClassName = cn(
    "absolute left-2 top-1/2 z-40 flex w-10 -translate-y-1/2 flex-col items-center gap-1",
    "rounded-xl border border-border/60 bg-card py-1.5 shadow-lg backdrop-blur-xl",
    "transition-opacity duration-200",
    revealed
      ? "opacity-100"
      : "pointer-events-none opacity-0 focus-within:pointer-events-auto focus-within:opacity-100",
  );

  return (
    <aside aria-label="Interval layout" className={stripClassName}>
      {MAIN_TILES.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          title={`${label} takes the big slot`}
          aria-label={`${label} takes the big slot`}
          aria-pressed={main === value}
          onClick={() => onMainChange(value)}
          className={buttonClassName(main === value)}
        >
          <Icon className="size-3.5" strokeWidth={1.75} />
        </button>
      ))}

      <span aria-hidden className="my-[3px] h-px w-4 bg-border/50" />

      {EDGES.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          title={`Move the ${main} to the ${label}`}
          aria-label={`Move the ${main} to the ${label}`}
          aria-pressed={edge === value}
          onClick={() => onEdgeChange(value)}
          className={buttonClassName(edge === value)}
        >
          <Icon className="size-3.5" strokeWidth={1.75} />
        </button>
      ))}
    </aside>
  );
};
