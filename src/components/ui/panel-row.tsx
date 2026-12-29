import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

interface PanelRowProps extends ComponentPropsWithoutRef<"button"> {
  icon: ReactNode;
  label: string;
  labelClassName?: string;
  trailing?: ReactNode;
  active?: boolean;
}

export const PanelRow = forwardRef<HTMLButtonElement, PanelRowProps>(
  (
    { icon, label, labelClassName, trailing, active = false, className, ...props },
    ref,
  ) => {
    const rowClassName = cn(
      "group/row relative flex h-7 w-full items-center gap-2 rounded-md px-2 text-sm outline-none transition-colors duration-150",
      "text-content-secondary",
      "hover:bg-accent hover:text-accent-foreground",
      "focus-visible:bg-accent focus-visible:text-accent-foreground",
      active && "bg-accent text-content-primary",
      className,
    );

    return (
      <button ref={ref} type="button" {...props} className={rowClassName}>
        {icon}
        <span className={cn("flex-1 text-left", labelClassName)}>{label}</span>
        {trailing}
      </button>
    );
  },
);

PanelRow.displayName = "PanelRow";
