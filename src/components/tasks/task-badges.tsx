import type React from "react";
import { Zap } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { Energy, Urgency } from "@/lib/store/tasks/types";

const URGENCY_LEVEL: Record<Urgency, number> = { low: 1, medium: 2, high: 3 };

const indicatorClassName =
  "inline-flex rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50";

/** Three rising bars for low/medium/high urgency. */
export const UrgencyMeter: React.FC<{ urgency?: Urgency }> = ({ urgency }) => {
  const level = urgency ? URGENCY_LEVEL[urgency] : 0;
  if (!level) return null;

  const label = `Urgency: ${urgency}`;

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            role="img"
            tabIndex={0}
            aria-label={label}
            className={cn(indicatorClassName, "items-end gap-[1.5px]")}
            style={{ height: 8 }}
          />
        }
      >
        <span
          className={cn(
            "w-[2.5px] rounded-[1px]",
            level >= 1 ? "bg-content-secondary" : "bg-border",
          )}
          style={{ height: 3 }}
        />
        <span
          className={cn(
            "w-[2.5px] rounded-[1px]",
            level >= 2 ? "bg-content-secondary" : "bg-border",
          )}
          style={{ height: 5.5 }}
        />
        <span
          className={cn(
            "w-[2.5px] rounded-[1px]",
            level >= 3 ? "bg-content-secondary" : "bg-border",
          )}
          style={{ height: 8 }}
        />
      </TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  );
};

export const EnergyLevel: React.FC<{ energy?: Energy }> = ({
  energy,
}) => {
  if (!energy) return null;

  const label = `Energy: ${energy} of 5`;

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            role="img"
            tabIndex={0}
            aria-label={label}
            className={cn(
              indicatorClassName,
              "items-center gap-0.5 text-content-tertiary",
            )}
          />
        }
      >
        <Zap strokeWidth={2.25} className="size-2.5" />
        <span className="font-mono text-3xs tabular-nums">{energy}/5</span>
      </TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  );
};
