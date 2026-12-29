import { lazy, Suspense } from "react";
import { useLocation } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { useAppearanceStore } from "@/lib/store/use-appearance-store";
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

const AppToaster = () => {
  const placement = useAppearanceStore(
    (state) => state.floatingPlayerPlacement,
  );
  const { pathname } = useLocation();
  const onInterval =
    pathname === "/interval" || pathname.startsWith("/interval/");
  const cornerVisible = placement === "corner" && !onInterval;

  return (
    <Toaster
      position="bottom-right"
      expand={false}
      offset={cornerVisible ? { bottom: 74, right: 18 } : undefined}
    />
  );
};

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
      <AppToaster />
    </>
  );
}
