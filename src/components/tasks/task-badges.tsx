import type React from "react";
import { Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Urgency } from "@/lib/store/tasks/types";

const URGENCY_LEVEL: Record<Urgency, number> = { low: 1, medium: 2, high: 3 };

/** Three rising bars for low/medium/high urgency. */
export const UrgencyMeter: React.FC<{ urgency?: Urgency }> = ({ urgency }) => {
  const level = urgency ? URGENCY_LEVEL[urgency] : 0;
  if (!level) return null;

  return (
    <span
      className="flex items-end gap-[1.5px]"
      style={{ height: 8 }}
      title={urgency ? `Urgency: ${urgency}` : undefined}
      aria-hidden={urgency ? undefined : true}
      aria-label={urgency ? `Urgency: ${urgency}` : undefined}
    >
      {[0, 1, 2].map((index) => (
        <span
          key={index}
          className={cn(
            "w-[2.5px] rounded-[1px]",
            index < level ? "bg-muted-foreground/70" : "bg-muted-foreground/20",
          )}
          style={{ height: 3 + index * 2.5 }}
        />
      ))}
    </span>
  );
};

export const EnergyLevel: React.FC<{ energy?: number }> = ({ energy }) => {
  if (!energy) return null;

  return (
    <span
      className="flex items-center gap-0.5 text-amber-500/90"
      title={`Energy: ${energy} of 5`}
    >
      <Zap strokeWidth={2.25} className="size-2.5" />
      <span className="font-mono text-[9px] tabular-nums">{energy}/5</span>
    </span>
  );
};

/** Quiet square icon button used by the card's hover cluster. */
export const taskActionClassName = cn(
  "flex size-6 items-center justify-center rounded-[5px] text-muted-foreground/60",
  "outline-none transition-colors hover:bg-accent hover:text-accent-foreground",
  "focus-visible:ring-2 focus-visible:ring-ring/50",
);
