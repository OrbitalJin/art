import type { FC, ReactNode } from "react";
import { Spinner } from "@/components/ui/spinner";
import { useSessionIndex } from "@/lib/store/session/index-store";

/**
 * Holds the app until the session index has hydrated and the one-shot file
 * migration has finished, so no screen can read a half-migrated session.
 */
export const BootGate: FC<{ children: ReactNode }> = ({ children }) => {
  const hydrated = useSessionIndex((state) => state.hydrated);
  const migration = useSessionIndex((state) => state.migration);

  if (hydrated) return <>{children}</>;

  const message =
    migration.status === "error" && migration.error
      ? migration.error
      : migration.status === "running"
        ? migration.total > 0
          ? `Updating sessions… ${migration.done}/${migration.total}`
          : "Updating sessions…"
        : "Loading Art…";

  return (
    <div className="flex h-screen w-screen flex-col items-center justify-center gap-4 bg-background text-foreground">
      {migration.status === "error" ? null : <Spinner className="size-8" />}
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
};
