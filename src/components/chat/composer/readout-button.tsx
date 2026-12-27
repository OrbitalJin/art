import { forwardRef } from "react";
import { cn } from "@/lib/utils";

interface ReadoutButtonProps
  extends Omit<React.ComponentPropsWithoutRef<"button">, "className"> {
  children?: React.ReactNode;
  label: string;
}

export const ReadoutButton = forwardRef<HTMLButtonElement, ReadoutButtonProps>(
  ({ children, label, ...props }, ref) => (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      className={cn(
        "inline-flex h-7 min-w-0 cursor-pointer items-center gap-1.5 rounded-md px-1.5",
        "font-sans text-[11.5px] text-foreground outline-none transition-colors",
        "hover:bg-accent/50",
        "focus-visible:ring-2 focus-visible:ring-ring/50",
        "disabled:pointer-events-none disabled:opacity-50",
      )}
      {...props}
    >
      {children}
    </button>
  ),
);

ReadoutButton.displayName = "ReadoutButton";
