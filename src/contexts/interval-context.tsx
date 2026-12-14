import { useIntervalPrefsStore } from "@/lib/store/use-interval-prefs-store";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useReducer,
  type ReactNode,
} from "react";
import { useTimer } from "react-timer-hook";

export type SessionVariant = "focus" | "shortBreak" | "longBreak";

interface IntervalContextValues {
  skip: () => void;
  variant: SessionVariant;
  current: number;
  seconds: number;
  minutes: number;
  isRunning: boolean;
  pause: () => void;
  resume: () => void;
  reset: () => void;
  totalSessions: number;
}

const IntervalContext = createContext<IntervalContextValues | null>(null);

interface Props {
  children: ReactNode;
}

export const IntervalContextProvider: React.FC<Props> = ({ children }) => {
  const focusTime = useIntervalPrefsStore((state) => state.focusTime);
  const shortBreakTime = useIntervalPrefsStore((state) => state.shortBreakTime);
  const longBreakTime = useIntervalPrefsStore((state) => state.longBreakTime);
  const sessionCount = useIntervalPrefsStore((state) => state.sessionCount);

  const [state, dispatch] = useReducer(reducer, initialState);

  const getTimeForVariant = useCallback(
    (v: SessionVariant) => {
      switch (v) {
        case "longBreak":
          return longBreakTime;
        case "shortBreak":
          return shortBreakTime;
        default:
          return focusTime;
      }
    },
    [focusTime, shortBreakTime, longBreakTime],
  );

  const generateExpiry = useCallback(
    (v: SessionVariant) => {
      const time = new Date();
      time.setSeconds(time.getSeconds() + getTimeForVariant(v) * 60);
      return time;
    },
    [getTimeForVariant],
  );

  const { seconds, minutes, isRunning, pause, resume, restart } = useTimer({
    autoStart: false,
    expiryTimestamp: generateExpiry("focus"),
    onExpire: () => {
      dispatch({ type: "ADVANCE", sessionCount });
      playBeep();
    },
  });

  // Keep the running timer in step with the variant the reducer advanced to.
  // Restarting on mount is a no-op (the timer was just created at focus), so
  // there is no need for a "skip the first render" guard.
  useEffect(() => {
    restart(generateExpiry(state.variant), false);
  }, [state.variant, restart, generateExpiry]);

  const skip = useCallback(() => {
    dispatch({ type: "ADVANCE", sessionCount });
    playBeep();
  }, [sessionCount]);

  const reset = useCallback(() => {
    dispatch({ type: "RESET" });
    restart(generateExpiry("focus"), false);
  }, [restart, generateExpiry]);

  return (
    <IntervalContext.Provider
      value={{
        skip,
        variant: state.variant,
        current: state.currentSession,
        seconds,
        minutes,
        isRunning,
        pause,
        resume,
        reset,
        totalSessions: sessionCount,
      }}
    >
      {children}
    </IntervalContext.Provider>
  );
};

export const useIntervalTimer = () => {
  const context = useContext(IntervalContext);

  if (!context) {
    throw new Error(
      "useIntervalTimer must be wrapped in a IntervalContextProvider",
    );
  }

  return context;
};

const playBeep = (frequency = 880, duration = 200) => {
  const context = new AudioContext();
  const oscillator = context.createOscillator();
  const gainNode = context.createGain();

  oscillator.type = "sine";
  oscillator.frequency.value = frequency;

  gainNode.gain.value = 0.05;

  oscillator.connect(gainNode);
  gainNode.connect(context.destination);

  oscillator.start();

  setTimeout(() => {
    oscillator.stop();
    void context.close();
  }, duration);
};

type State = {
  variant: SessionVariant;
  currentSession: number;
};

type Action = { type: "ADVANCE"; sessionCount: number } | { type: "RESET" };

const initialState: State = {
  variant: "focus",
  currentSession: 0,
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "ADVANCE": {
      if (state.variant === "focus") {
        const nextSession = state.currentSession + 1;
        const nextVariant =
          nextSession >= action.sessionCount ? "longBreak" : "shortBreak";

        return {
          variant: nextVariant,
          currentSession: nextSession,
        };
      }

      if (state.variant === "shortBreak") {
        return {
          ...state,
          variant: "focus",
        };
      }

      return {
        variant: "focus",
        currentSession: 0,
      };
    }

    case "RESET":
      return initialState;

    default:
      return state;
  }
}
