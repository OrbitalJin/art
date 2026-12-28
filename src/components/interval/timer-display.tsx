import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import { useIntervalTimer } from "@/contexts/interval-context";

interface TimerTicksProps {
  completed: number;
  total: number;
  tone: string;
}

export const TimerTicks: React.FC<TimerTicksProps> = ({
  completed,
  total,
  tone,
}) => (
  <span className="flex flex-wrap items-center gap-1" aria-hidden="true">
    {Array.from({ length: total }, (_, index) => (
      <span
        key={index}
        className={cn(
          "h-[3px] w-4 rounded-full",
          index < completed ? tone : "bg-muted",
        )}
      />
    ))}
  </span>
);

interface TimerProgressProps {
  progress: number;
  tone: string;
  className?: string;
}

export const TimerProgress: React.FC<TimerProgressProps> = ({
  progress,
  tone,
  className,
}) => {
  const clamped = Math.max(0, Math.min(100, progress));

  return (
    <div
      role="progressbar"
      aria-label="Session progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
      className={cn(
        "h-0.5 w-full overflow-hidden rounded-full bg-muted",
        className,
      )}
    >
      <div
        className={cn("h-full rounded-full", tone)}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
};

interface TimerControlsProps {
  session: ReturnType<typeof useIntervalTimer>;
  size?: "default" | "fullscreen";
}

export const TimerControls: React.FC<TimerControlsProps> = ({
  session,
  size = "default",
}) => {
  const large = size === "fullscreen";
  const primaryLabel = session.isRunning ? "Pause timer" : "Start timer";
  const iconButtonClassName = cn(
    "size-7 rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground",
    large && "size-9 rounded-lg",
  );

  return (
    <div
      className={cn(
        "flex items-center gap-1.5",
        large && "gap-2.5",
      )}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Reset timer"
        title="Reset timer"
        onClick={session.reset}
        className={iconButtonClassName}
      >
        <RotateCcw className={cn("size-3.5", large && "size-4")} />
      </Button>

      <Button
        type="button"
        size="sm"
        aria-label={primaryLabel}
        onClick={session.isRunning ? session.pause : session.resume}
        className={cn(
          "h-[30px] gap-1.5 rounded-lg px-3 text-[11px] font-medium",
          large && "h-10 gap-2 rounded-xl px-5 text-xs",
        )}
      >
        {session.isRunning ? (
          <Pause className={cn("size-3 fill-current", large && "size-3.5")} />
        ) : (
          <Play className={cn("size-3 fill-current", large && "size-3.5")} />
        )}
        <span>{session.isRunning ? "Pause" : "Start"}</span>
      </Button>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Skip session"
        title="Skip session"
        onClick={session.skip}
        className={iconButtonClassName}
      >
        <SkipForward className={cn("size-3.5", large && "size-4")} />
      </Button>
    </div>
  );
};
