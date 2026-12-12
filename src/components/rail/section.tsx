import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface Props {
  label: string;
  count?: ReactNode;
  /** A status LED before the label; ochre only means a human is needed. */
  led?: "ochre" | "emerald";
  children: ReactNode;
  className?: string;
}

/** A status section (Needs you, Plan): always open when it has content. */
export const RailSection: React.FC<Props> = ({
  label,
  count,
  led,
  children,
  className,
}) => {
  const sectionClassName = cn(
    "border-t border-border/70 px-2.5 py-2.5 first:border-t-0",
    className,
  );

  const ledClassName = cn(
    "size-1.5 shrink-0 rounded-full",
    led === "ochre" && "bg-amber-500 ring-[3px] ring-amber-500/15",
    led === "emerald" && "bg-emerald-500",
  );

  return (
    <section className={sectionClassName}>
      <header className="mb-1.5 flex items-center gap-2">
        {led ? <span aria-hidden className={ledClassName} /> : null}
        <h4 className="text-[11.5px] font-medium text-foreground/70">
          {label}
        </h4>
        {count !== undefined && (
          <span className="ml-auto font-mono text-[10.5px] text-muted-foreground/60">
            {count}
          </span>
        )}
      </header>
      {children}
    </section>
  );
};
