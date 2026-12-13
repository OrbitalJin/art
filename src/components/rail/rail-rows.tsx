import { cn } from "@/lib/utils";

export const EmptyNote: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => (
  <p className="px-2 pb-1 text-[10.5px] leading-snug text-muted-foreground/60">
    {children}
  </p>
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
    style={{ paddingLeft: 8 + indent * 10 }}
    className={cn(
      "flex min-h-7 w-full items-center gap-2 rounded-md py-1 pr-2 text-left",
      "text-[11.5px] text-foreground/70 outline-none transition-colors",
      "hover:bg-accent/30 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
      "disabled:pointer-events-none",
      active && "bg-accent/25 text-foreground",
      className,
    )}
  >
    {children}
  </button>
);
