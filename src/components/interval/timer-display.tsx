import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import {
  useIntervalTimer,
  type SessionVariant,
} from "@/contexts/interval-context";

interface SessionDotsProps {
  current: number;
  total: number;
}

export const SessionDots: React.FC<SessionDotsProps> = ({ current, total }) => (
  <div className="mx-auto flex w-[9.5rem] flex-wrap justify-center gap-2">
    {[...Array(total).keys()].map((i) => (
      <div
        key={i}
        className={cn(
          "h-4 w-2 rounded-full",
          i < current ? "bg-primary" : "bg-primary/30",
        )}
      />
    ))}
  </div>
);

interface TimerControlsProps {
  session: ReturnType<typeof useIntervalTimer>;
}

export const TimerControls: React.FC<TimerControlsProps> = ({ session }) => {
  const primaryLabel = session.isRunning ? "Pause timer" : "Start timer";

  return (
    <div
      className={cn(
        "mt-3 flex items-center gap-2 rounded-full border border-border bg-background/70 p-1.5 shadow-sm backdrop-blur",
      )}
    >
      <Button
        variant="ghost"
        size="icon"
        aria-label="Reset timer"
        title="Reset timer"
        className="size-7 rounded-full"
        onClick={session.reset}
      >
        <RotateCcw className="h-3.5 w-3.5" />
      </Button>

      <Button
        size="sm"
        aria-label={primaryLabel}
        onClick={session.isRunning ? session.pause : session.resume}
        className="h-7 gap-1.5 rounded-full px-3 shadow-sm"
      >
        {session.isRunning ? (
          <Pause className="h-3.5 w-3.5" />
        ) : (
          <Play className="h-3.5 w-3.5" />
        )}
        <span>{session.isRunning ? "Pause" : "Start"}</span>
      </Button>

      <Button
        variant="ghost"
        size="icon"
        aria-label="Skip session"
        title="Skip session"
        className="size-7 rounded-full"
        onClick={session.skip}
      >
        <SkipForward className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
};

const VARIANT_BG: Record<SessionVariant, string> = {
  focus: "bg-primary",
  shortBreak: "bg-emerald-500",
  longBreak: "bg-sky-500",
};

interface TimerProgressProps {
  progress: number;
  variant: SessionVariant;
}

export const TimerProgress: React.FC<TimerProgressProps> = ({
  progress,
  variant,
}) => {
  const clamped = Math.max(0, Math.min(100, progress));

  return (
    <div
      role="progressbar"
      aria-label="Session progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
      className="h-[3px] w-36 overflow-hidden rounded-full bg-muted"
    >
      <div
        className={cn("h-full rounded-full", VARIANT_BG[variant])}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
};
