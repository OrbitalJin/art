import type { ReactNode } from "react";
import { ChevronRightIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The shared memory hint. A single spark, a regular trace row, and the detail
 * behind a hairline rail. It is the one place the transcript allows a warm
 * accent, so memory reads as a hunch rather than a tool result.
 */
export const MemorySpark: React.FC<{ className?: string }> = ({ className }) => (
  <span
    aria-hidden
    className={cn(
      "select-none text-primary opacity-[.85]",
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
        "group/hint flex w-fit max-w-full cursor-pointer items-center gap-[0.5em] rounded-md border-0 bg-transparent py-[0.15em] pr-[0.35em] pl-0 text-left font-normal outline-none transition-colors focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50",
        "text-[0.8125rem] leading-[1.35] tracking-[-0.006em] text-content-secondary hover:text-foreground",
      )}
    >
      <MemorySpark className="text-[0.92em] leading-none" />
      <span
        className={cn(
          "shrink-0 whitespace-nowrap",
          tone === "error" && "text-destructive",
        )}
      >
        {label}
      </span>
      {detail ? (
        <span className="min-w-0 truncate text-content-tertiary">{detail}</span>
      ) : null}
      {children ? (
        <ChevronRightIcon
          aria-hidden
          className={cn(
            "size-[0.9em] shrink-0 text-content-tertiary transition-transform duration-200 motion-reduce:transition-none",
            open && "rotate-90",
          )}
        />
      ) : null}
    </button>

    {children && open ? (
      <div className="mt-[0.45em] mb-0.5 min-w-0 border-l border-border pb-0.5 pl-[0.9em] text-[0.8125rem] leading-[1.65]">
        {children}
      </div>
    ) : null}
  </div>
);
