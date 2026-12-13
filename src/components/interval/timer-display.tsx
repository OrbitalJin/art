import { memo } from "react";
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

export const TimerControls: React.FC<TimerControlsProps> = ({ session }) => (
  <div
    className={cn(
      "absolute bottom-[15%] flex items-center",
      "gap-2 rounded-full border bg-background/70 p-2 shadow-sm backdrop-blur",
      "opacity-0 transition-opacity duration-200 group-hover:opacity-80",
    )}
  >
    <Button
      variant="ghost"
      size="icon"
      className="rounded-full"
      onClick={session.reset}
    >
      <RotateCcw className="h-4 w-4" />
    </Button>

    <Button
      size="icon"
      className="rounded-full shadow-sm"
      onClick={session.isRunning ? session.pause : session.resume}
    >
      {session.isRunning ? (
        <Pause className="h-4 w-4" />
      ) : (
        <Play className="h-4 w-4" />
      )}
    </Button>

    <Button
      variant="ghost"
      size="icon"
      className="rounded-full"
      onClick={session.skip}
    >
      <SkipForward className="h-4 w-4" />
    </Button>
  </div>
);

const VARIANT_BG: Record<SessionVariant, string> = {
  focus: "bg-primary",
  shortBreak: "bg-green-300",
  longBreak: "bg-blue-300",
};

interface TimerFillProps {
  fullscreen?: boolean;
  progress: number;
  variant: SessionVariant;
}

export const TimerFill = memo<TimerFillProps>(
  ({ progress, variant, fullscreen }) => {
    const clamped = 100 - Math.max(0, Math.min(100, progress));

    return (
      <div
        className={cn(
          "pointer-events-none absolute inset-[8px]",
          "overflow-hidden rounded-tl lg:rounded-l-md transition-all group-hover:inset-0",
          fullscreen ? "rounded-l-md" : "rounded-tl-md lg:rounded-l-md",
        )}
      >
        <div
          className={cn(
            "absolute right-0 bottom-0 left-0 opacity-10 transition-[height] duration-300 ease-linear",
            VARIANT_BG[variant],
          )}
          style={{ height: `${clamped}%` }}
        />
      </div>
    );
  },
);
