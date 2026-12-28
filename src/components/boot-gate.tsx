import type { FC, ReactNode } from "react";
import { Spinner } from "@/components/ui/spinner";
import { useSessionIndex } from "@/lib/store/session/index-store";

/**
 * Holds the app until the session index has hydrated, surfacing a failed
 * hydrate rather than rendering over data that could not be read.
 */
export const BootGate: FC<{ children: ReactNode }> = ({ children }) => {
  const hydrated = useSessionIndex((state) => state.hydrated);
  const error = useSessionIndex((state) => state.hydrationError);

  if (hydrated) return <>{children}</>;

  return (
    <div className="flex h-screen w-screen flex-col items-center justify-center gap-4 bg-background text-foreground">
      {error ? null : <Spinner className="size-8" />}
      <p className="text-sm text-content-secondary">{error ?? "Loading Art…"}</p>
    </div>
  );
};
