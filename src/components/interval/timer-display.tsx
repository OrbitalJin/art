import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useIntervalTimer } from "@/contexts/interval-context";

interface SessionSegmentsProps {
  total: number;
  completed: number;
  progress: number;
  active: boolean;
  tone: string;
  className?: string;
}

export const SessionSegments: React.FC<SessionSegmentsProps> = ({
  total,
  completed,
  progress,
  active,
  tone,
  className,
}) => (
  <div
    role="progressbar"
    aria-label="Session progress"
    aria-valuemin={0}
    aria-valuemax={100}
    aria-valuenow={Math.round(
      active ? progress : (completed / Math.max(1, total)) * 100,
    )}
    className={cn("flex h-0.5 gap-1", total > 10 && "gap-0.5", className)}
  >
    {Array.from({ length: total }, (_, index) => {
      const fill =
        index < completed
          ? 100
          : active && index === completed
            ? Math.max(0, Math.min(100, progress))
            : 0;
      return (
        <span
          key={index}
          className="relative h-full flex-1 overflow-hidden rounded-full bg-muted"
        >
          <span
            className={cn("absolute inset-y-0 left-0 rounded-full", tone)}
            style={{ width: `${fill}%` }}
          />
        </span>
      );
    })}
  </div>
);

interface TimerControlsProps {
  session: ReturnType<typeof useIntervalTimer>;
  size?: "default" | "fullscreen";
  /** False on the stacked mobile timer, where a full-width primary is too loud. */
  fill?: boolean;
}

export const TimerControls: React.FC<TimerControlsProps> = ({
  session,
  size = "default",
  fill = true,
}) => {
  const large = size === "fullscreen";
  const primaryLabel = session.isRunning ? "Pause timer" : "Start timer";
  const actionClassName = cn(
    "h-7 px-1.5 text-[9.5px] font-normal text-muted-foreground hover:bg-accent hover:text-accent-foreground",
    large && "h-9 px-2 text-[11px]",
  );

  return (
    <div className={cn("flex items-center gap-2", large && "gap-2.5")}>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label="Reset timer"
        title="Reset timer"
        onClick={session.reset}
        className={actionClassName}
      >
        Reset
      </Button>

      <Button
        type="button"
        size="sm"
        aria-label={primaryLabel}
        onClick={session.isRunning ? session.pause : session.resume}
        className={cn(
          "h-[29px] rounded-[5px] px-2 text-[10px] font-medium",
          fill ? "flex-1" : "px-5",
          large && "h-10 flex-none rounded-lg px-5 text-xs",
        )}
      >
        {session.isRunning ? "Pause" : "Start"}
      </Button>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label="Skip session"
        title="Skip session"
        onClick={session.skip}
        className={actionClassName}
      >
        Skip
      </Button>
    </div>
  );
};
