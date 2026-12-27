import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/sonner";
import { Chrome } from "./chrome";
import { cn } from "@/lib/utils";

const HiddenPlayer = lazy(() =>
  import("@/components/audio/hidden-player").then((m) => ({
    default: m.HiddenPlayer,
  }))
);

interface LayoutProps {
  children?: React.ReactNode;
}

export function Layout({ children }: LayoutProps) {
  return (
    <>
      <div
        className={cn(
          "relative flex h-screen w-screen flex-col overflow-hidden rounded-none border border-border",
          "bg-background text-foreground antialiased select-none"
        )}
      >
        <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
          {children}
        </div>
        <Chrome />
      </div>
      <Suspense fallback={null}>
        <HiddenPlayer />
      </Suspense>
      <Toaster position="bottom-right" expand={false} />
    </>
  );
}
