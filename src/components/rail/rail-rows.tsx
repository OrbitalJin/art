import { cn } from "@/lib/utils";

export const EmptyNote: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => (
  <p className="text-[11px] leading-snug text-content-secondary">{children}</p>
);

export const Row: React.FC<{
  onClick?: () => void;
  active?: boolean;
  children: React.ReactNode;
  className?: string;
}> = ({ onClick, active, children, className }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={!onClick}
    className={cn(
      "flex min-h-7 w-full items-center gap-2 rounded-md px-2 py-1 text-left",
      "text-[11.5px] text-content-secondary outline-none transition-colors",
      "hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
      "disabled:pointer-events-none",
      active && "bg-accent text-foreground",
      className,
    )}
  >
    {children}
  </button>
);
