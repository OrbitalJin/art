import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/sonner";
import { Chrome } from "./chrome";
import { cn } from "@/lib/utils";
import { ChromeProvider } from "@/contexts/chrome-context";

const HiddenPlayer = lazy(() =>
  import("@/components/audio/hidden-player").then((m) => ({
    default: m.HiddenPlayer,
  })),
);

interface LayoutProps {
  children?: React.ReactNode;
}

export function Layout({ children }: LayoutProps) {
  return (
    <>
      <ChromeProvider>
        <div
          className={cn(
            "relative flex flex-row h-screen w-screen bg-background text-foreground border rounded-md",
            "antialiased select-none overflow-hidden",
          )}
        >
          <main
            className={cn(
              "flex-1 min-w-0 flex transition-all duration-300 overflow-hidden",
            )}
          >
            {children}
          </main>

          <Chrome />
        </div>
      </ChromeProvider>
      <Suspense fallback={null}>
        <HiddenPlayer />
      </Suspense>
      <Toaster position="top-center" expand={false} />
    </>
  );
}
