import { cn } from "@/lib/utils";
import { useIntervalPrefsStore } from "@/lib/store/use-interval-prefs-store";
import { useIntervalTimer } from "@/contexts/interval-context";
import { SessionDots, TimerControls, TimerProgress } from "./timer-display";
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
  const focusTime = useIntervalPrefsStore((s) => s.focusTime);
  const shortBreakTime = useIntervalPrefsStore((s) => s.shortBreakTime);
  const longBreakTime = useIntervalPrefsStore((s) => s.longBreakTime);
  const session = useIntervalTimer();

  const totalMinutes =
    session.variant === "shortBreak"
      ? shortBreakTime
      : session.variant === "longBreak"
        ? longBreakTime
        : focusTime;
  const totalSeconds = Math.max(1, totalMinutes * 60);
  const remainingSeconds = session.minutes * 60 + session.seconds;
  const progress = Math.max(
    0,
    Math.min(100, ((totalSeconds - remainingSeconds) / totalSeconds) * 100),
  );

  return (
    <div
      className={cn(
        className,
        "relative flex h-full flex-col",
        "items-center justify-center p-2",
        // Digits size off the tile, so the clock stays legible as a side tile.
        "[container-type:size]",
      )}
    >

      {!session.isRunning && (
        <TimerSettings fullscreen={fullscreen} setFullscreen={setFullscreen} />
      )}

      <div className="mx-auto flex flex-col items-center gap-3">
        <p className="tracking-widest text-content-secondary">
          {capitalize(session.variant)}
        </p>

        <p
          className="text-[clamp(1.75rem,13cqmin,3.25rem)] text-content-primary"
          style={{ fontFamily: "monospace" }}
        >
          {session.minutes}:
          {session.seconds < 10 ? `0${session.seconds}` : session.seconds}
        </p>

        <TimerProgress progress={progress} variant={session.variant} />

        <SessionDots current={session.current} total={totalSessions} />
      </div>

      <TimerControls session={session} />
    </div>
  );
};
