import { cn } from "@/lib/utils";

export const EmptyNote: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => (
  <p className="text-[10px] leading-snug text-muted-foreground">{children}</p>
);

export const Row: React.FC<{
  onClick?: () => void;
  active?: boolean;
  indent?: number;
  children: React.ReactNode;
  className?: string;
}> = ({ onClick, active, indent = 0, children, className }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={!onClick}
    style={{ paddingLeft: 6 + indent * 10 }}
    className={cn(
      "flex min-h-7 w-full items-center gap-2 rounded-md py-1 pr-2 text-left",
      "text-[11px] text-muted-foreground outline-none transition-colors",
      "hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
      "disabled:pointer-events-none",
      active && "bg-accent text-foreground",
      className,
    )}
  >
    {children}
  </button>
);
