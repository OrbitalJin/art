import { Check, Move, SlidersHorizontal } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import type { IntervalPreset } from "@/lib/interval/layout";
import { cn } from "@/lib/utils";

const PRESETS: Record<
  IntervalPreset,
  { label: string; title: string }
> = {
  split: { label: "50 / 50", title: "Clock and memo, even" },
  "wide-memo": { label: "Wide memo", title: "More room to write" },
  "wide-clock": { label: "Wide clock", title: "Bigger clock" },
};

const PRESET_ORDER: readonly IntervalPreset[] = [
  "split",
  "wide-memo",
  "wide-clock",
];

const PresetGlyph: React.FC<{ preset: IntervalPreset }> = ({ preset }) => {
  const [left, right] =
    preset === "split"
      ? [10, 10]
      : preset === "wide-memo"
        ? [7, 13]
        : [13, 7];
  return (
    <svg viewBox="0 0 24 16" className="size-[20px]" aria-hidden="true">
      <rect x="1" y="1" width={left} height="14" rx="1.4" fill="currentColor" />
      <rect
        x={1 + left + 2}
        y="1"
        width={right}
        height="14"
        rx="1.4"
        fill="currentColor"
        opacity=".42"
      />
    </svg>
  );
};

interface LayoutMenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  preset: IntervalPreset;
  onSelectPreset: (preset: IntervalPreset) => void;
  arranging: boolean;
  onArrangeChange: (arranging: boolean) => void;
}

export const LayoutMenu: React.FC<LayoutMenuProps> = ({
  open,
  onOpenChange,
  preset,
  onSelectPreset,
  arranging,
  onArrangeChange,
}) => (
  <Popover open={open} onOpenChange={onOpenChange}>
    <PopoverTrigger
      render={
        <button
          type="button"
          aria-label="Layout"
          title="Layout"
          className={cn(
            "pointer-events-auto flex size-[1.875rem] shrink-0 items-center justify-center rounded-md",
            "text-content-secondary outline-none transition-colors",
            "hover:bg-accent hover:text-accent-foreground",
            "focus-visible:ring-2 focus-visible:ring-ring/50",
            (open || arranging) && "bg-accent text-accent-foreground",
          )}
        />
      }
    >
      <SlidersHorizontal className="size-3.5" strokeWidth={1.75} />
    </PopoverTrigger>

    <PopoverContent
      align="start"
      side="bottom"
      sideOffset={6}
      className="w-[212px] gap-0 rounded-[10px] border border-border bg-popover p-1.5 text-popover-foreground shadow-lg ring-0"
    >
      <div className="flex items-center justify-between px-1.5 pt-0.5 pb-1">
        <span className="text-[10.5px] font-semibold">Layout</span>
        <kbd className="inline-flex h-4 items-center rounded-sm border border-border bg-muted px-1 font-mono text-[8px] text-muted-foreground">
          Esc
        </kbd>
      </div>

      <div className="flex flex-col gap-px">
        {PRESET_ORDER.map((id) => {
          const active = id === preset;
          return (
            <button
              key={id}
              type="button"
              title={PRESETS[id].title}
              aria-pressed={active}
              onClick={() => onSelectPreset(id)}
              className={cn(
                "flex h-8 w-full items-center gap-2 rounded-md px-1.5 text-left outline-hidden focus-visible:ring-2 focus-visible:ring-ring/50",
                "hover:bg-accent hover:text-accent-foreground",
                active && "bg-accent text-accent-foreground",
              )}
            >
              <span
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center text-muted-foreground",
                  active && "text-primary",
                )}
              >
                <PresetGlyph preset={id} />
              </span>
              <span className="flex-1 text-[10.5px] font-medium">
                {PRESETS[id].label}
              </span>
              {active ? (
                <Check className="size-3 shrink-0 text-primary" />
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="my-1 h-px bg-border" />

      <div className="flex h-8 items-center gap-2 rounded-md px-1.5">
        <span className="flex size-5 shrink-0 items-center justify-center text-muted-foreground">
          <Move className="size-3.5" />
        </span>
        <span className="flex-1 text-[10.5px] font-medium">Arrange panes</span>
        <Switch
          size="sm"
          checked={arranging}
          onCheckedChange={onArrangeChange}
          aria-label="Arrange panes"
        />
      </div>
    </PopoverContent>
  </Popover>
);
