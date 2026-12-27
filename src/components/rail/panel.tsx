import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * One flat inspector section: a 24px header row with its icon, label and
 * right-aligned mono summary, followed by the section body. Sections stack
 * edge-to-edge with a single hairline between them.
 */
export const InspectorSection: React.FC<{
  icon?: LucideIcon;
  label: string;
  summary?: ReactNode;
  className?: string;
  children: ReactNode;
}> = ({ icon: Icon, label, summary, className, children }) => (
  <section
    className={cn(
      "border-t border-border px-3 py-2.5 first:border-t-0",
      className,
    )}
  >
    <header className="flex min-h-6 items-center gap-2 pb-2">
      {Icon ? (
        <Icon
          strokeWidth={1.75}
          className="size-3 shrink-0 text-muted-foreground"
        />
      ) : null}
      <h4 className="text-[11px] font-semibold text-foreground">{label}</h4>
      {summary !== undefined && summary !== null ? (
        <span className="ml-auto flex min-w-0 items-center justify-end gap-1.5 truncate font-mono text-[9px] text-muted-foreground">
          {summary}
        </span>
      ) : null}
    </header>
    <div className="min-w-0">{children}</div>
  </section>
);
