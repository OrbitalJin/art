import { useState } from "react";
import { addMonths, format, subMonths } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTasksStore } from "@/lib/store/use-tasks-store";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { useTaskCounts } from "@/hooks/use-task-counts";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

const navButtonClassName = cn(
  "flex size-7 shrink-0 items-center justify-center rounded-[6px] text-muted-foreground/60",
  "outline-none transition-colors hover:bg-accent hover:text-foreground",
  "focus-visible:ring-2 focus-visible:ring-ring/50",
);

const MONTH_LABELS = Array.from({ length: 12 }, (_, index) =>
  format(new Date(2020, index, 1), "MMM"),
);

/**
 * The month lives in the sidebar so the calendar grid can own the full height
 * of the page and line up with the sidebar itself.
 */
export const TaskCalendarNav: React.FC = () => {
  const month = useTasksStore((state) => state.calendarMonth);
  const setMonth = useTasksStore((state) => state.setCalendarMonth);
  const setTasksState = useUIStateStore((state) => state.setTasksState);
  const setActiveProject = useTasksStore((state) => state.setActiveProject);

  const counts = useTaskCounts();
  const undated = counts.views.nodate;

  const [pickerOpen, setPickerOpen] = useState(false);
  // The picker browses its own year so stepping through it does not move the
  // calendar until a month is actually chosen.
  const [pickerYear, setPickerYear] = useState(month.getFullYear());

  const handlePickerOpenChange = (open: boolean) => {
    setPickerOpen(open);
    if (open) setPickerYear(month.getFullYear());
  };

  const selectMonth = (index: number) => {
    setMonth(new Date(pickerYear, index, 1));
    setPickerOpen(false);
  };

  const stepYear = (delta: number) =>
    setPickerYear((year) => year + delta);

  return (
    <div className="mx-2 flex h-9 shrink-0 items-center gap-0.5">
      <button
        type="button"
        aria-label="Previous month"
        onClick={() => setMonth(subMonths(month, 1))}
        className={navButtonClassName}
      >
        <ChevronLeft strokeWidth={1.75} className="size-3.5" />
      </button>

      <Popover open={pickerOpen} onOpenChange={handlePickerOpenChange}>
        <PopoverTrigger
          render={
            <button
              type="button"
              aria-label={`Choose month, ${format(month, "MMMM yyyy")}`}
              className={cn(
                "flex h-full min-w-0 flex-1 items-center justify-center gap-1 rounded-[6px] px-1",
                "text-xs font-medium text-foreground/85 outline-none",
                "transition-colors hover:bg-accent hover:text-foreground",
                "focus-visible:ring-2 focus-visible:ring-ring/50",
                pickerOpen && "bg-accent text-foreground",
              )}
            />
          }
        >
          <span className="truncate">{format(month, "MMMM yyyy")}</span>
        </PopoverTrigger>
        <PopoverContent
          align="center"
          side="bottom"
          sideOffset={6}
          className="w-56 gap-1.5 p-2"
        >
          <div className="flex items-center justify-between">
            <button
              type="button"
              aria-label="Previous year"
              onClick={() => stepYear(-1)}
              className={navButtonClassName}
            >
              <ChevronLeft strokeWidth={1.75} className="size-3.5" />
            </button>

            <span className="font-mono text-2xs tabular-nums text-foreground/70">
              {pickerYear}
            </span>

            <button
              type="button"
              aria-label="Next year"
              onClick={() => stepYear(1)}
              className={navButtonClassName}
            >
              <ChevronRight strokeWidth={1.75} className="size-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1">
            {MONTH_LABELS.map((label, index) => {
              const active =
                pickerYear === month.getFullYear() && index === month.getMonth();

              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => selectMonth(index)}
                  aria-current={active ? "true" : undefined}
                  className={cn(
                    "h-7 rounded-[6px] text-2xs outline-none transition-colors",
                    "focus-visible:ring-2 focus-visible:ring-ring/50",
                    active
                      ? "bg-accent font-medium text-foreground"
                      : "text-foreground/70 hover:bg-accent hover:text-foreground",
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>

      <button
        type="button"
        aria-label="Next month"
        onClick={() => setMonth(addMonths(month, 1))}
        className={navButtonClassName}
      >
        <ChevronRight strokeWidth={1.75} className="size-3.5" />
      </button>

      <button
        type="button"
        onClick={() => setMonth(new Date())}
        className={cn(
          "h-7 shrink-0 rounded-[6px] px-1.5 text-2xs text-muted-foreground/70",
          "outline-none transition-colors hover:bg-accent hover:text-foreground",
          "focus-visible:ring-2 focus-visible:ring-ring/50",
        )}
      >
        Today
      </button>

      {undated > 0 ? (
        <button
          type="button"
          onClick={() => {
            setActiveProject("all");
            setTasksState({ filter: "nodate" });
          }}
          className={cn(
            "h-7 shrink-0 rounded-[6px] px-1.5 font-mono text-3xs text-muted-foreground/50",
            "outline-none transition-colors hover:bg-accent hover:text-foreground",
            "focus-visible:ring-2 focus-visible:ring-ring/50",
          )}
        >
          {undated} undated
        </button>
      ) : null}
    </div>
  );
};
