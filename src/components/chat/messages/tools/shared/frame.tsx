import { type FC, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The one card in the message flow. Every card — a tool result, an approval, a
 * question — is this flat square frame: a hairline border at `card` elevation,
 * a 28px header, and a body behind a hairline rule. Given `onToggle`, the
 * header carries the chevron and opens the body.
 */
export const CardShell: FC<React.ComponentProps<"section">> = ({
  className,
  children,
  ...props
}) => (
  <section
    {...props}
    className={cn(
      "my-1.5 min-w-0 overflow-hidden rounded-lg border border-border bg-card",
      className,
    )}
  >
    {children}
  </section>
);

export const CardHeader: FC<{
  icon?: ReactNode;
  title: ReactNode;
  /** Extra classes on the title, for a status-colored label. */
  titleClassName?: string;
  meta?: ReactNode;
  /** A one-word hint at the right: "Review", "Answer". */
  action?: ReactNode;
  open?: boolean;
  onToggle?: () => void;
  className?: string;
}> = ({
  icon,
  title,
  titleClassName,
  meta,
  action,
  open = false,
  onToggle,
  className,
}) => {
  const rowClassName = cn(
    "flex h-7 w-full min-w-0 items-center gap-2 px-2.5 text-left",
    onToggle &&
      "cursor-pointer outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50",
    className,
  );

  const content = (
    <>
      {icon}
      <span
        className={cn(
          "min-w-0 flex-1 truncate text-[11px] font-medium text-foreground",
          titleClassName,
        )}
      >
        {title}
      </span>
      {meta ? (
        <span className="flex min-w-0 shrink-0 items-center gap-1.5 font-mono text-2xs text-content-secondary">
          {meta}
        </span>
      ) : null}
      {action}
      {onToggle ? (
        <ChevronDown
          strokeWidth={2}
          className={cn(
            "size-3.5 shrink-0 text-content-secondary transition-transform",
            !open && "-rotate-90",
          )}
        />
      ) : null}
    </>
  );

  if (!onToggle) return <div className={rowClassName}>{content}</div>;

  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      className={rowClassName}
    >
      {content}
    </button>
  );
};

export const CardBody: FC<{ className?: string; children: ReactNode }> = ({
  className,
  children,
}) => (
  <div className={cn("border-t border-border px-2.5 py-2", className)}>
    {children}
  </div>
);
