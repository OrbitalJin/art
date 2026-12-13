import { cn } from "@/lib/utils";

export const ReadoutButton: React.FC<{
  onClick: () => void;
  children: React.ReactNode;
  label: string;
}> = ({ onClick, children, label }) => (
  <button
    type="button"
    aria-label={label}
    onClick={onClick}
    className={cn(
      "inline-flex h-6 min-w-0 items-center gap-1 rounded-md px-1.5",
      "font-sans text-[11.5px] text-muted-foreground/80 outline-none",
      "transition-colors hover:bg-accent/40 hover:text-foreground",
      "focus-visible:ring-2 focus-visible:ring-ring/50",
    )}
  >
    {children}
  </button>
);
