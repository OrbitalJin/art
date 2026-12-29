import { Check, Move, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import type { IntervalPreset } from "@/lib/interval/layout";
import { cn } from "@/lib/utils";

const PRESET_COPY: Record<
  IntervalPreset,
  { label: string; description: string }
> = {
  studio: { label: "Three columns", description: "Timer · memo · queue" },
  "wide-memo": { label: "Wide memo", description: "Thin rails, more page" },
  "wide-queue": { label: "Wide queue", description: "More room for up next" },
};

const PRESET_ORDER: readonly IntervalPreset[] = [
  "studio",
  "wide-memo",
  "wide-queue",
];

const PresetGlyph: React.FC<{ preset: IntervalPreset }> = ({ preset }) => {
  if (preset === "studio") {
    return (
      <svg viewBox="0 0 24 16" className="size-[22px]" aria-hidden="true">
        <rect x="1" y="1" width="6" height="14" rx="1.4" fill="currentColor" />
        <rect
          x="9"
          y="1"
          width="6"
          height="14"
          rx="1.4"
          fill="currentColor"
          opacity=".35"
        />
        <rect
          x="17"
          y="1"
          width="6"
          height="14"
          rx="1.4"
          fill="currentColor"
          opacity=".55"
        />
      </svg>
    );
  }

  if (preset === "wide-memo") {
    return (
      <svg viewBox="0 0 24 16" className="size-[22px]" aria-hidden="true">
        <rect
          x="1"
          y="1"
          width="4"
          height="14"
          rx="1.2"
          fill="currentColor"
          opacity=".45"
        />
        <rect
          x="6.5"
          y="1"
          width="11"
          height="14"
          rx="1.4"
          fill="currentColor"
        />
        <rect
          x="19"
          y="1"
          width="4"
          height="14"
          rx="1.2"
          fill="currentColor"
          opacity=".45"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 16" className="size-[22px]" aria-hidden="true">
      <rect
        x="1"
        y="1"
        width="4"
        height="14"
        rx="1.2"
        fill="currentColor"
        opacity=".45"
      />
      <rect
        x="6.5"
        y="1"
        width="8"
        height="14"
        rx="1.4"
        fill="currentColor"
        opacity=".55"
      />
      <rect x="16" y="1" width="7" height="14" rx="1.4" fill="currentColor" />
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
        <Button
          type="button"
          variant="ghost"
          size="sm"
          title="Layout"
          className={cn(
            "h-6 gap-1 rounded-md px-1.5 text-[9.5px] font-normal text-muted-foreground hover:bg-accent hover:text-accent-foreground",
            (open || arranging) && "bg-muted text-foreground",
          )}
        />
      }
    >
      <SlidersHorizontal className="size-3" />
      Layout
    </PopoverTrigger>

    <PopoverContent
      align="end"
      side="bottom"
      sideOffset={6}
      className="w-[248px] gap-0 rounded-[10px] border border-border bg-popover p-2 text-popover-foreground shadow-lg ring-0"
    >
      <div className="flex items-center justify-between px-1 pt-0.5 pb-1.5">
        <span className="text-[11px] font-semibold tracking-[-0.01em]">
          Layout
        </span>
        <kbd className="inline-flex h-4 min-w-0 items-center rounded-sm border border-border bg-muted px-1 font-mono text-[8px] text-muted-foreground">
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
              aria-pressed={active}
              onClick={() => onSelectPreset(id)}
              className={cn(
                "group flex min-h-[34px] w-full items-center gap-2 rounded-md px-1.5 py-1 text-left outline-hidden focus-visible:ring-2 focus-visible:ring-ring/50",
                "hover:bg-accent hover:text-accent-foreground",
                active && "bg-accent text-accent-foreground",
              )}
            >
              <span
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center text-muted-foreground group-hover:text-accent-foreground",
                  active && "text-primary group-hover:text-primary",
                )}
              >
                <PresetGlyph preset={id} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[10.5px] leading-tight font-medium">
                  {PRESET_COPY[id].label}
                </span>
                <span
                  className={cn(
                    "block text-[9px] leading-tight text-muted-foreground group-hover:text-accent-foreground",
                    active && "text-accent-foreground",
                  )}
                >
                  {PRESET_COPY[id].description}
                </span>
              </span>
              {active ? (
                <Check className="size-3 shrink-0 text-primary" />
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="mx-1 my-1.5 h-px bg-border" />

      <div className="flex items-center gap-2 rounded-md px-1.5 py-1.5">
        <span className="flex size-7 shrink-0 items-center justify-center text-muted-foreground">
          <Move className="size-3.5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[10.5px] leading-tight font-medium">
            Arrange panes
          </span>
          <span className="block text-[9px] leading-tight text-muted-foreground">
            Drag grips · drag seams
          </span>
        </span>
        <Switch
          size="sm"
          checked={arranging}
          onCheckedChange={onArrangeChange}
          aria-label="Arrange panes"
        />
      </div>

      <p className="mx-1 mt-1 border-t border-border pt-2 text-[9px] leading-relaxed text-muted-foreground">
        Saved with this layout. Drag a seam to resize; drag a pane grip to
        reorder.
      </p>
    </PopoverContent>
  </Popover>
);
