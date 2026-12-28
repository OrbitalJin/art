import type { ReactNode } from "react";
import { useIntervalTimer } from "@/contexts/interval-context";
import { useIntervalPrefsStore } from "@/lib/store/use-interval-prefs-store";
import { cn } from "@/lib/utils";
import { PHASE_TONE } from "./timer-phase";
import {
  TimerControls,
  TimerProgress,
  TimerTicks,
} from "./timer-display";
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

interface TimerProps {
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

  return (
    <div
      className={cn(
        "flex h-full min-h-0 flex-col overflow-y-auto",
        compact ? "px-5 py-3.5" : "px-5 pt-3.5 pb-2.5",
        className,
      )}
    >
      <div className="flex h-6 min-w-0 shrink-0 items-center gap-1.5">
        {leading}
        <span
          aria-hidden="true"
          className={cn("size-1.5 shrink-0 rounded-full", timer.tone.dot)}
        />
        <span className="flex min-w-0 flex-1 items-baseline gap-1 text-[11px] font-medium tracking-[-0.005em] whitespace-nowrap text-foreground">
          <span className="shrink-0">{timer.tone.label}</span>
          <span className="truncate font-normal text-muted-foreground">
            · {timer.sessionSub}
          </span>
        </span>
        <TimerSettings
          className="-mr-1"
          fullscreen={timer.fullscreen}
          setFullscreen={timer.setFullscreen}
        />
      </div>

      <div className={cn("shrink-0", compact ? "mt-3" : "mt-[15px]")}>
        <div
          className={cn(
            "font-mono leading-none font-normal tracking-[-0.06em] whitespace-nowrap text-foreground tabular-nums",
            compact ? "text-[40px]" : "text-[48px]",
          )}
        >
          {String(session.minutes).padStart(2, "0")}
          <span className="px-px text-muted-foreground">:</span>
          {String(session.seconds).padStart(2, "0")}
        </div>

        <TimerProgress
          progress={timer.progress}
          tone={timer.tone.bar}
          className="mt-[11px]"
        />

        <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
          <span>{timer.caption}</span>
          <span className="font-mono text-[8.5px] tabular-nums">
            {timer.ends}
          </span>
        </div>

        <div className="mt-[11px] flex items-center gap-2">
          <TimerTicks
            completed={timer.completed}
            total={session.totalSessions}
            tone={timer.tone.bar}
          />
          <span className="shrink-0 font-mono text-[8.5px] text-muted-foreground tabular-nums">
            {timer.completed} / {session.totalSessions}
          </span>
        </div>

        <div className="mt-[13px]">
          <TimerControls session={session} />
        </div>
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

  return (
    <div className="relative flex h-full min-h-0 w-full flex-1 flex-col items-center justify-center gap-5 overflow-y-auto bg-background px-6 py-10">
      <TimerSettings
        className="absolute top-3 right-3"
        fullscreen={timer.fullscreen}
        setFullscreen={timer.setFullscreen}
      />

      <div className="flex items-center gap-2 text-[11px] font-medium tracking-[0.13em] text-muted-foreground uppercase">
        <span
          aria-hidden="true"
          className={cn("size-1.5 rounded-full", timer.tone.dot)}
        />
        {timer.tone.label}
        <span className="font-normal tracking-normal normal-case">
          · {timer.sessionSub}
        </span>
      </div>

      <div className="font-mono text-[clamp(4rem,16vw,9rem)] leading-none font-normal tracking-[-0.06em] whitespace-nowrap text-foreground tabular-nums">
        {String(session.minutes).padStart(2, "0")}
        <span className="px-1 text-muted-foreground">:</span>
        {String(session.seconds).padStart(2, "0")}
      </div>

      <TimerProgress
        progress={timer.progress}
        tone={timer.tone.bar}
        className="h-1 w-[min(360px,70vw)]"
      />

      <div className="flex w-[min(360px,70vw)] items-center justify-between gap-4 text-[10px] text-muted-foreground">
        <span>{timer.caption}</span>
        <span className="font-mono tabular-nums">{timer.ends}</span>
      </div>

      <div className="flex items-center gap-2">
        <TimerTicks
          completed={timer.completed}
          total={session.totalSessions}
          tone={timer.tone.bar}
        />
        <span className="shrink-0 font-mono text-[8.5px] text-muted-foreground tabular-nums">
          {timer.completed} / {session.totalSessions}
        </span>
      </div>

      <div className="mt-2">
        <TimerControls session={session} size="fullscreen" />
      </div>
    </div>
  );
};
