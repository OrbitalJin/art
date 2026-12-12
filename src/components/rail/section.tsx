import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface Props {
  label: string;
  count?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** A status section (Needs you, Plan): always open when it has content. */
export const RailSection: React.FC<Props> = ({
  label,
  count,
  children,
  className,
}) => {
  const sectionClassName = cn(
    "border-t border-border/40 px-3 py-2.5 first:border-t-0",
    className,
  );

  return (
    <section className={sectionClassName}>
      <header className="mb-1.5 flex items-center gap-2">
        <h4 className="text-[11.5px] font-medium text-foreground/70">
          {label}
        </h4>
        {count !== undefined && (
          <span className="ml-auto font-mono text-[10px] text-muted-foreground/60">
            {count}
          </span>
        )}
      </header>
      {children}
    </section>
  );
};
