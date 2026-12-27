import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

interface PanelRowProps extends ComponentPropsWithoutRef<"button"> {
  icon: ReactNode;
  label: string;
  trailing?: ReactNode;
  active?: boolean;
}

export const PanelRow = forwardRef<HTMLButtonElement, PanelRowProps>(
  ({ icon, label, trailing, active = false, className, ...props }, ref) => {
    const rowClassName = cn(
      "group/row relative flex h-7 w-full items-center gap-2 rounded-md px-2 text-xs outline-none transition-colors duration-150",
      "text-foreground",
      "hover:bg-accent hover:text-accent-foreground",
      "focus-visible:bg-accent focus-visible:text-accent-foreground",
      active && "bg-accent text-foreground",
      className,
    );

    return (
      <button ref={ref} type="button" {...props} className={rowClassName}>
        {icon}
        <span className="flex-1 text-left">{label}</span>
        {trailing}
      </button>
    );
  },
);

PanelRow.displayName = "PanelRow";
