import { cn } from "@/lib/utils";

/** Quiet square icon button used by a task card's hover cluster. */
export const taskActionClassName = cn(
  "flex size-6 items-center justify-center rounded-[5px] text-muted-foreground/60",
  "outline-none transition-colors hover:bg-accent hover:text-accent-foreground",
  "focus-visible:ring-2 focus-visible:ring-ring/50",
);
