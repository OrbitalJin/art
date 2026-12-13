import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Coffee,
  Maximize,
  Minimize,
  Minus,
  Plus,
  Settings2,
  Sunset,
  Timer as TimerIcon,
  X,
} from "lucide-react";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerTrigger,
} from "../ui/drawer";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog";
import { useIntervalStore } from "@/lib/store/use-interval-store";

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [query]);

  return matches;
}

interface TimerSettingsProps {
  fullscreen?: boolean;
  setFullscreen?: (fullscreen: boolean) => void;
}

export const TimerSettings: React.FC<TimerSettingsProps> = ({
  fullscreen,
  setFullscreen,
}) => {
  const [open, setOpen] = useState(false);
  const isDesktop = useMediaQuery("(min-width: 1024px)");

  const settingsTrigger = (
    <Button
      variant="ghost"
      size="icon"
      className={cn(
        "absolute top-2 h-8 w-8 rounded-full",
        fullscreen || !isDesktop ? "left-2" : "right-2",
        "opacity-0 transition-all duration-200",
        "group-hover:opacity-60 hover:opacity-100 focus-visible:opacity-100",
      )}
    >
      <Settings2 className="h-4 w-4" />
    </Button>
  );

  const fullscreenButton = (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => setFullscreen?.(!fullscreen)}
      className={cn(
        "absolute bottom-2 right-2 h-8 w-8 rounded-full",
        "opacity-0 transition-all duration-200",
        "group-hover:opacity-60 hover:opacity-100 focus-visible:opacity-100",
      )}
    >
      {fullscreen ? (
        <Minimize className="h-4 w-4" />
      ) : (
        <Maximize className="h-4 w-4" />
      )}
    </Button>
  );

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        {fullscreenButton}
        <DialogTrigger render={settingsTrigger} />
        <DialogContent className="gap-0 p-0 sm:max-w-sm sm:rounded-2xl">
          <div className="flex items-center justify-between border-b px-5 py-4">
            <DialogTitle className="text-base font-semibold">
              Timer settings
            </DialogTitle>
          </div>
          <div className="px-5 pb-6 pt-2">
            <TimerSettingsContent />
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <>
      {fullscreenButton}
      <Drawer open={open} onOpenChange={setOpen} direction="bottom">
        <DrawerTrigger asChild>{settingsTrigger}</DrawerTrigger>
        <DrawerContent className="rounded-t-2xl">
          <div className="mx-auto w-full max-w-md">
            <div className="mx-auto mb-4 mt-3 h-1 w-10 rounded-full bg-muted-foreground/20" />
            <div className="px-4 pb-8">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-base font-semibold">Timer settings</h2>
                <DrawerClose asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 rounded-full"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </DrawerClose>
              </div>
              <TimerSettingsContent />
            </div>
          </div>
        </DrawerContent>
      </Drawer>
    </>
  );
};

const TimerSettingsContent = () => {
  const sessionCount = useIntervalStore((s) => s.sessionCount);
  const focusTime = useIntervalStore((s) => s.focusTime);
  const shortBreakTime = useIntervalStore((s) => s.shortBreakTime);
  const longBreakTime = useIntervalStore((s) => s.longBreakTime);

  const setSessionCount = useIntervalStore((s) => s.setSessionCount);
  const setFocusTime = useIntervalStore((s) => s.setFocusTime);
  const setShortBreakTime = useIntervalStore((s) => s.setShortBreakTime);
  const setLongBreakTime = useIntervalStore((s) => s.setLongBreakTime);

  return (
    <div className="space-y-1 pt-2">
      {[
        { Icon: TimerIcon, label: "Focus", hint: "Per session", value: focusTime, set: setFocusTime },
        { Icon: Coffee, label: "Short break", hint: "Between sessions", value: shortBreakTime, set: setShortBreakTime },
        { Icon: Sunset, label: "Long break", hint: "After full cycle", value: longBreakTime, set: setLongBreakTime },
      ].map(({ Icon, label, hint, value, set }) => (
        <SettingRow
          key={label}
          icon={<Icon className="h-4 w-4" />}
          label={label}
          hint={hint}
          value={value}
          suffix="min"
          onIncrement={() => set(value + 5)}
          onDecrement={() => set(Math.max(5, value - 5))}
        />
      ))}
      <div className="pt-1">
        <p className="mb-2 px-1 text-xs font-medium uppercase tracking-widest text-muted-foreground">
          Sessions
        </p>
        <SessionCountPicker value={sessionCount} onChange={setSessionCount} />
      </div>
    </div>
  );
};

interface SettingRowProps {
  icon: React.ReactNode;
  label: string;
  hint: string;
  value: number;
  suffix: string;
  onIncrement: () => void;
  onDecrement: () => void;
}

const SettingRow: React.FC<SettingRowProps> = ({
  icon,
  label,
  hint,
  value,
  suffix,
  onIncrement,
  onDecrement,
}) => (
  <div className="flex items-center gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-muted/40">
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
      {icon}
    </span>
    <div className="min-w-0 flex-1">
      <p className="text-sm font-medium leading-none">{label}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
    </div>
    <StepInput
      value={value}
      suffix={suffix}
      onIncrement={onIncrement}
      onDecrement={onDecrement}
    />
  </div>
);

interface StepInputProps {
  value: number;
  suffix: string;
  onIncrement: () => void;
  onDecrement: () => void;
}

const StepInput: React.FC<StepInputProps> = ({
  value,
  suffix,
  onIncrement,
  onDecrement,
}) => (
  <div className="flex items-center gap-1 rounded-lg border bg-background p-0.5">
    <Button
      variant="ghost"
      size="icon"
      className="h-7 w-7 rounded-md text-muted-foreground hover:text-foreground"
      onClick={onDecrement}
    >
      <Minus className="h-3 w-3" />
    </Button>
    <span className="min-w-[3.5rem] text-center text-sm font-medium tabular-nums">
      {value}
      <span className="ml-0.5 text-xs font-normal text-muted-foreground">
        {suffix}
      </span>
    </span>
    <Button
      variant="ghost"
      size="icon"
      className="h-7 w-7 rounded-md text-muted-foreground hover:text-foreground"
      onClick={onIncrement}
    >
      <Plus className="h-3 w-3" />
    </Button>
  </div>
);

interface SessionCountPickerProps {
  value: number;
  onChange: (n: number) => void;
}

const SESSION_OPTIONS = [2, 3, 4, 5, 6];

const SessionCountPicker: React.FC<SessionCountPickerProps> = ({
  value,
  onChange,
}) => (
  <div className="flex gap-2">
    {SESSION_OPTIONS.map((n) => (
      <button
        key={n}
        onClick={() => onChange(n)}
        className={cn(
          "flex h-9 flex-1 items-center justify-center rounded-lg border text-sm font-medium transition-colors",
          value === n
            ? "border-primary bg-primary text-primary-foreground"
            : "border-transparent bg-muted text-muted-foreground hover:border-border hover:text-foreground",
        )}
      >
        {n}
      </button>
    ))}
  </div>
);
