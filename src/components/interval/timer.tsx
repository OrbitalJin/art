import { cn } from "@/lib/utils";
import { useIntervalPrefsStore } from "@/lib/store/use-interval-prefs-store";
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
  const totalSessions = useIntervalPrefsStore((s) => s.sessionCount);
  const session = useIntervalTimer();

  return (
    <div
      className={cn(
        className,
        "group relative flex h-full flex-col",
        "items-center justify-center p-2",
        // Digits size off the tile, so the clock stays legible as a side tile.
        "[container-type:size]",
      )}
    >
      <TimerFill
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
            "text-[clamp(1.75rem,13cqmin,3.25rem)] text-foreground/80",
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
