import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * One flat inspector section: a 24px header row with its label and
 * right-aligned mono summary, followed by the section body. Sections stack
 * edge-to-edge with a single hairline between them.
 */
export const InspectorSection: React.FC<{
  label: string;
  summary?: ReactNode;
  className?: string;
  children: ReactNode;
}> = ({ label, summary, className, children }) => (
  <section
    className={cn(
      "border-t border-border px-3 py-2.5 first:border-t-0",
      className,
    )}
  >
    <header className="flex min-h-6 items-center gap-2 pb-2">
      <h4 className="text-[9.5px] font-medium tracking-[0.01em] text-content-secondary">
        {label}
      </h4>
      {summary !== undefined && summary !== null ? (
        <span className="ml-auto flex min-w-0 items-center justify-end gap-1.5 truncate font-mono text-[9px] tabular-nums text-content-tertiary">
          {summary}
        </span>
      ) : null}
    </header>
    <div className="min-w-0">{children}</div>
  </section>
);
