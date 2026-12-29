import type { ReactNode } from "react";
import { useIntervalTimer } from "@/contexts/interval-context";
import { useIntervalPrefsStore } from "@/lib/store/use-interval-prefs-store";
import { cn } from "@/lib/utils";
import { PHASE_TONE } from "./timer-phase";
import { SessionSegments, TimerControls } from "./timer-display";
import { TimerSettings } from "./timer-settings";

const formatClock = (seconds: number) => {
  const end = new Date(Date.now() + seconds * 1000);
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(end);
};

const useTimerView = () => {
  const session = useIntervalTimer();
  const focusTime = useIntervalPrefsStore((state) => state.focusTime);
  const shortBreakTime = useIntervalPrefsStore(
    (state) => state.shortBreakTime,
  );
  const longBreakTime = useIntervalPrefsStore((state) => state.longBreakTime);
  const fullscreen = useIntervalPrefsStore((state) => state.fullscreen);
  const setFullscreen = useIntervalPrefsStore((state) => state.setFullscreen);

  const totalMinutes =
    session.variant === "longBreak"
      ? longBreakTime
      : session.variant === "shortBreak"
        ? shortBreakTime
        : focusTime;
  const totalSeconds = Math.max(1, totalMinutes * 60);
  const remainingSeconds = session.minutes * 60 + session.seconds;
  const progress = Math.max(
    0,
    Math.min(100, ((totalSeconds - remainingSeconds) / totalSeconds) * 100),
  );
  const tone = PHASE_TONE[session.variant];
  const completed = Math.max(
    0,
    Math.min(session.totalSessions, session.current),
  );
  const sessionSub =
    session.variant === "focus"
      ? `session ${Math.min(session.current + 1, session.totalSessions)} of ${session.totalSessions}`
      : session.variant === "shortBreak"
        ? `after session ${completed} of ${session.totalSessions}`
        : "cycle complete";
  const caption =
    session.variant === "focus"
      ? "until short break"
      : session.variant === "shortBreak"
        ? "until next focus"
        : "until next cycle";
  const ends = session.isRunning
    ? `ends ${formatClock(remainingSeconds)}`
    : "paused";

  return {
    session,
    progress,
    tone,
    completed,
    sessionSub,
    caption,
    ends,
    fullscreen,
    setFullscreen,
  };
};

const TimeDisplay: React.FC<{
  minutes: number;
  seconds: number;
  className?: string;
}> = ({ minutes, seconds, className }) => (
  <div
    className={cn(
      "font-mono leading-none font-normal tracking-[-0.055em] whitespace-nowrap text-foreground tabular-nums",
      className,
    )}
  >
    {String(minutes).padStart(2, "0")}
    <span className="px-px text-muted-foreground">:</span>
    {String(seconds).padStart(2, "0")}
  </div>
);

interface TimerProps {
  /** Mobile-only compact player footer; desktop has a dedicated queue column. */
  footer?: ReactNode;
  /** Arrange-mode grip rendered ahead of the phase label. */
  leading?: ReactNode;
  compact?: boolean;
  className?: string;
}

export const Timer: React.FC<TimerProps> = ({
  footer,
  leading,
  compact = false,
  className,
}) => {
  const timer = useTimerView();
  const { session } = timer;
  const active = session.variant === "focus";

  return (
    <div
      className={cn(
        "flex h-full min-h-0 min-w-0 flex-col overflow-y-auto",
        compact ? "px-5 py-3.5" : "px-5 pt-6 pb-3.5",
        className,
      )}
    >
      <div className="flex h-4 min-w-0 shrink-0 items-center gap-1.5">
        {leading}
        <span className="shrink-0 text-[10.5px] leading-none font-medium whitespace-nowrap text-foreground">
          {timer.tone.label}
        </span>
        <span className="min-w-0 truncate text-[10px] leading-none text-muted-foreground">
          {timer.sessionSub}
        </span>
        <TimerSettings
          className="-mr-1.5"
          fullscreen={timer.fullscreen}
          setFullscreen={timer.setFullscreen}
        />
      </div>

      <TimeDisplay
        minutes={session.minutes}
        seconds={session.seconds}
        className={cn(
          "mt-[15px] shrink-0",
          compact ? "text-[38px]" : "text-[44px]",
        )}
      />

      <SessionSegments
        total={session.totalSessions}
        completed={timer.completed}
        progress={timer.progress}
        active={active}
        tone={timer.tone.bar}
        className="mt-[13px] shrink-0"
      />

      <div className="mt-2 flex shrink-0 items-center justify-between gap-2 text-[9.5px] text-muted-foreground">
        <span>{timer.caption}</span>
        <span className="font-mono text-[8px] tabular-nums">{timer.ends}</span>
      </div>

      <div className={cn("shrink-0", compact ? "mt-5" : "mt-6")}>
        <TimerControls session={session} fill={!compact} />
      </div>

      {footer ? (
        <>
          <div className="min-h-0 flex-1" />
          {footer}
        </>
      ) : null}
    </div>
  );
};

export const FullscreenTimer: React.FC = () => {
  const timer = useTimerView();
  const { session } = timer;
  const active = session.variant === "focus";

  return (
    <div className="relative flex h-full min-h-0 w-full flex-1 flex-col items-center justify-center gap-5 overflow-y-auto bg-background px-6 py-10">
      <TimerSettings
        className="absolute top-3 right-3 ml-0"
        fullscreen={timer.fullscreen}
        setFullscreen={timer.setFullscreen}
      />

      <div className="flex items-center gap-2 text-[11px] font-medium text-muted-foreground">
        <span className="text-foreground">{timer.tone.label}</span>
        <span>{timer.sessionSub}</span>
      </div>

      <TimeDisplay
        minutes={session.minutes}
        seconds={session.seconds}
        className="text-[clamp(4rem,16vw,9rem)]"
      />

      <SessionSegments
        total={session.totalSessions}
        completed={timer.completed}
        progress={timer.progress}
        active={active}
        tone={timer.tone.bar}
        className="w-[min(360px,70vw)]"
      />

      <div className="flex w-[min(360px,70vw)] items-center justify-between gap-4 text-[10px] text-muted-foreground">
        <span>{timer.caption}</span>
        <span className="font-mono tabular-nums">{timer.ends}</span>
      </div>

      <div className="mt-2">
        <TimerControls session={session} size="fullscreen" />
      </div>
    </div>
  );
};
