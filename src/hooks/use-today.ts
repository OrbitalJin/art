import { useEffect, useState } from "react";
import { startOfToday } from "date-fns";

/**
 * The local calendar day, rolled over at midnight while the app stays open.
 */
export function useToday(): Date {
  const [today, setToday] = useState(() => startOfToday());

  useEffect(() => {
    let timeoutId: number;

    const schedule = () => {
      const now = new Date();
      const tomorrow = new Date(now);
      tomorrow.setHours(24, 0, 0, 0);

      timeoutId = window.setTimeout(
        () => {
          setToday(startOfToday());
          schedule();
        },
        tomorrow.getTime() - now.getTime() + 50,
      );
    };

    schedule();
    return () => window.clearTimeout(timeoutId);
  }, []);

  return today;
}
