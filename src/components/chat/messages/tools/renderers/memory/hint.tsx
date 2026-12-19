import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The shared memory hint. A single gradient spark, a lyric verb, and the
 * detail behind a hairline fold. It is the one place the transcript allows a
 * warm accent, so memory reads as a hunch rather than a tool result.
 */
export const MemorySpark: React.FC<{ className?: string }> = ({ className }) => (
  <span
    aria-hidden
    className={cn(
      "select-none text-primary/60",
      className,
    )}
  >
    ✦
  </span>
);

interface MemoryHintProps {
  label: string;
  detail?: ReactNode;
  open: boolean;
  onToggle: () => void;
  children?: ReactNode;
  /** A muted hint for undone or failed work. */
  tone?: "default" | "error";
  className?: string;
}

export const MemoryHint: React.FC<MemoryHintProps> = ({
  label,
  detail,
  open,
  onToggle,
  children,
  tone = "default",
  className,
}) => (
  <div className={cn("relative mt-2 min-w-0", className)}>
    <button
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      className={cn(
        "flex w-fit max-w-full items-center gap-1.5 rounded-sm text-xs outline-none",
        "transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
      )}
    >
      <MemorySpark className="text-[11px]" />
      <span
        className={cn(
          "shrink-0 font-medium",
          tone === "error"
            ? "text-destructive/80"
            : "text-primary/80",
        )}
      >
        {label}
      </span>
      {detail ? (
        <span className="min-w-0 truncate text-muted-foreground/65">
          {detail}
        </span>
      ) : null}
      {children ? (
        <ChevronDown
          aria-hidden
          className={cn(
            "size-3 shrink-0 text-muted-foreground/45 transition-transform",
            !open && "-rotate-90",
          )}
        />
      ) : null}
    </button>

    {children && open ? (
      <div
        className={cn(
          "mt-1.5 border-t border-border/50 pt-1.5 pl-4",
          "animate-in fade-in duration-150",
        )}
      >
        {children}
      </div>
    ) : null}
  </div>
);
