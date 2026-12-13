import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from "lucide-react";
import type { Edge, Main } from "@/lib/interval/layout";
import { cn } from "@/lib/utils";

const MAIN_TILES: { value: Main; label: string }[] = [
  { value: "clock", label: "Clock" },
  { value: "memo", label: "Memo" },
];

const EDGES: { value: Edge; label: string; Icon: typeof ArrowLeft }[] = [
  { value: "left", label: "left", Icon: ArrowLeft },
  { value: "right", label: "right", Icon: ArrowRight },
  { value: "top", label: "top", Icon: ArrowUp },
  { value: "bottom", label: "bottom", Icon: ArrowDown },
];

interface Props {
  main: Main;
  edge: Edge;
  onMainChange: (main: Main) => void;
  onEdgeChange: (edge: Edge) => void;
  className?: string;
}

const buttonClass = (active: boolean) =>
  cn(
    "flex h-6 items-center justify-center rounded-full text-[11px] font-medium transition-colors duration-150",
    active
      ? "bg-primary text-primary-foreground"
      : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
  );

/**
 * Arrangement picker for the interval bento: which tile takes the spanning
 * slot, and which edge it sits on. Hidden until the page is hovered, so the
 * tiles stay the only thing on screen.
 */
export const LayoutSwitch: React.FC<Props> = ({
  main,
  edge,
  onMainChange,
  onEdgeChange,
  className,
}) => (
  <div
    role="group"
    aria-label="Interval layout"
    className={cn(
      "flex items-center gap-1 rounded-full border border-border/40 bg-background/70 p-0.5 shadow-sm backdrop-blur-md",
      className,
    )}
  >
    {MAIN_TILES.map(({ value, label }) => (
      <button
        key={value}
        type="button"
        aria-pressed={main === value}
        title={`${label} takes the big slot`}
        onClick={() => onMainChange(value)}
        className={cn(buttonClass(main === value), "px-2")}
      >
        {label}
      </button>
    ))}

    <span aria-hidden className="mx-0.5 h-4 w-px bg-border/60" />

    {EDGES.map(({ value, label, Icon }) => (
      <button
        key={value}
        type="button"
        aria-label={`Move the ${main} ${label}`}
        aria-pressed={edge === value}
        title={`${main === "clock" ? "Clock" : "Memo"} on the ${label}`}
        onClick={() => onEdgeChange(value)}
        className={cn(buttonClass(edge === value), "size-6")}
      >
        <Icon className="size-3.5" />
      </button>
    ))}
  </div>
);
