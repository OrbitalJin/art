import { useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  label: string;
  count?: ReactNode;
  /** A status LED before the label; ochre only means a human is needed. */
  led?: "ochre" | "emerald";
  children: ReactNode;
  className?: string;
  /** Turn the header into a disclosure row. Status sections stay open unless
   * they opt in, except Needs you, which defaults open but can be folded. */
  collapsible?: boolean;
  defaultOpen?: boolean;
}

/** A status section (Needs you, Plan): flat, and open when it has content. */
export const RailSection: React.FC<Props> = ({
  label,
  count,
  led,
  children,
  className,
  collapsible = false,
  defaultOpen = true,
}) => {
  const [open, setOpen] = useState(defaultOpen);

  const sectionClassName = cn(
    "border-t border-border/70 px-2.5 py-2.5 first:border-t-0",
    className,
  );

  const ledClassName = cn(
    "size-1.5 shrink-0 rounded-full",
    led === "ochre" && "bg-amber-500 ring-[3px] ring-amber-500/15",
    led === "emerald" && "bg-emerald-500",
  );

  if (collapsible) {
    return (
      <section className={sectionClassName}>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          className={cn(
            "-mx-1.5 flex w-[calc(100%+0.75rem)] items-center gap-2 rounded-md px-1.5 py-1 text-left",
            "outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50",
          )}
        >
          {led ? <span aria-hidden className={ledClassName} /> : null}
          <span className="text-xs font-medium text-foreground/80">
            {label}
          </span>
          {count !== undefined && (
            <span className="ml-auto font-mono text-2xs text-muted-foreground/60">
              {count}
            </span>
          )}
          <ChevronRight
            strokeWidth={2}
            className={cn(
              "size-3.5 shrink-0 text-muted-foreground/40 transition-transform",
              open && "rotate-90",
            )}
          />
        </button>
        {open ? <div className="mt-0.5">{children}</div> : null}
      </section>
    );
  }

  return (
    <section className={sectionClassName}>
      <header className="mb-1.5 flex items-center gap-2">
        {led ? <span aria-hidden className={ledClassName} /> : null}
        <h4 className="text-xs font-medium text-foreground/70">
          {label}
        </h4>
        {count !== undefined && (
          <span className="ml-auto font-mono text-2xs text-muted-foreground/60">
            {count}
          </span>
        )}
      </header>
      {children}
    </section>
  );
};
