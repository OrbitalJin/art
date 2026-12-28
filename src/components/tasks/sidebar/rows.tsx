import type { ReactNode } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  label: string;
  count: number;
  active: boolean;
  marker: ReactNode;
  onSelect: () => void;
  onRename?: () => void;
  onDelete?: () => void;
}

const iconButtonClassName = cn(
  "flex size-5 items-center justify-center rounded-md text-content-secondary",
  "outline-none transition-colors hover:bg-accent hover:text-accent-foreground",
  "focus-visible:ring-2 focus-visible:ring-ring/50",
);

/** One sidebar row: marker, label, count. Hover swaps the count for actions. */
export const TaskRow: React.FC<Props> = ({
  label,
  count,
  active,
  marker,
  onSelect,
  onRename,
  onDelete,
}) => {
  const hasActions = Boolean(onRename || onDelete);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    onSelect();
  };

  const stop = (event: React.SyntheticEvent) => event.stopPropagation();

  return (
    <div
      role="button"
      tabIndex={0}
      aria-current={active ? "true" : undefined}
      onClick={onSelect}
      onKeyDown={handleKeyDown}
      className={cn(
        "group flex h-[1.875rem] w-full min-w-0 cursor-pointer items-center gap-2 select-none",
        "rounded-md px-1.5 text-[0.71875rem] outline-none transition-colors",
        "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50",
        active
          ? "bg-accent text-foreground"
          : "text-content-secondary hover:bg-accent hover:text-accent-foreground",
      )}
    >
      <span className="flex size-4 shrink-0 items-center justify-center">
        {marker}
      </span>

      <span className="min-w-0 flex-1 truncate">{label}</span>

      <span className="relative grid shrink-0 items-center justify-items-end">
        <span
          className={cn(
            "col-start-1 row-start-1 font-mono text-3xs",
            active ? "text-content-primary" : "text-content-tertiary",
            hasActions && "group-hover:opacity-0 group-focus-within:opacity-0",
          )}
        >
          {count}
        </span>

        {hasActions ? (
          <span
            className="col-start-1 row-start-1 flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
            onClick={stop}
            onKeyDown={stop}
          >
            {onRename ? (
              <button
                type="button"
                aria-label={`Rename ${label}`}
                onClick={onRename}
                className={iconButtonClassName}
              >
                <Pencil strokeWidth={1.75} className="size-3" />
              </button>
            ) : null}
            {onDelete ? (
              <button
                type="button"
                aria-label={`Delete ${label}`}
                onClick={onDelete}
                className={cn(
                  iconButtonClassName,
                  "hover:bg-destructive/10 hover:text-destructive",
                )}
              >
                <Trash2 strokeWidth={1.75} className="size-3" />
              </button>
            ) : null}
          </span>
        ) : null}
      </span>
    </div>
  );
};
