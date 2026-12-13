import { cn } from "@/lib/utils";
import { useIntervalStore } from "@/lib/store/use-interval-store";
import { useIntervalTimer } from "@/contexts/interval-context";
import { SessionDots, TimerControls, TimerFill } from "./timer-display";
import { TimerSettings } from "./timer-settings";

function capitalize(str: string) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

interface TimerProps {
  className?: string;
  fullscreen?: boolean;
  setFullscreen?: (fullscreen: boolean) => void;
}

export const Timer: React.FC<TimerProps> = ({
  className,
  fullscreen,
  setFullscreen,
}) => {
  const totalSessions = useIntervalStore((s) => s.sessionCount);
  const session = useIntervalTimer();

  return (
    <div
      className={cn(
        className,
        "group relative flex h-full flex-col",
        "items-center justify-center rounded-tl-md lg:rounded-l-md bg-card/50 p-2 shadow-sm",
        fullscreen ? "rounded-l-md" : "rounded-tl-md lg:rounded-l-md",
      )}
    >
      <div className="absolute -z-10 h-full w-full bg-secondary/5" />

      <TimerFill
        fullscreen={fullscreen}
        variant={session.variant}
        progress={session.current ?? 0}
      />

      {!session.isRunning && (
        <TimerSettings fullscreen={fullscreen} setFullscreen={setFullscreen} />
      )}

      <div className="mx-auto flex flex-col items-center gap-4">
        <p className="tracking-widest text-muted-foreground">
          {capitalize(session.variant)}
        </p>

        <p
          className={cn(
            "text-5xl lg:text-6xl text-foreground/80",
            "transition-opacity opacity-70 group-hover:opacity-100",
          )}
          style={{ fontFamily: "monospace" }}
        >
          {session.minutes}:
          {session.seconds < 10 ? `0${session.seconds}` : session.seconds}
        </p>

        <SessionDots current={session.current} total={totalSessions} />
      </div>

      <TimerControls session={session} />
    </div>
  );
};
