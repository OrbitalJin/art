import { useState } from "react";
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
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog";
import { useIntervalPrefsStore } from "@/lib/store/use-interval-prefs-store";
import { useMediaQuery } from "@/hooks/use-media-query";

const SAVED_HINT = "Changes apply to the next session.";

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
      aria-label="Timer settings"
      title="Timer settings"
      className={cn(
        "absolute top-2 left-2 h-8 w-8 rounded-full",
        "text-content-secondary opacity-70 transition-opacity",
        "hover:opacity-100 focus-visible:opacity-100",
      )}
    >
      <Settings2 className="h-4 w-4" />
    </Button>
  );

  const fullscreenButton = (
    <Button
      variant="ghost"
      size="icon"
      aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
      title={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
      onClick={() => setFullscreen?.(!fullscreen)}
      className={cn(
        "absolute bottom-2 right-2 h-8 w-8 rounded-full",
        "text-content-secondary opacity-70 transition-opacity",
        "hover:opacity-100 focus-visible:opacity-100",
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
        <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-sm">
          <div className="border-b px-5 py-4">
            <DialogTitle className="text-base font-semibold">
              Timer settings
            </DialogTitle>
            <DialogDescription className="mt-1 text-xs">
              {SAVED_HINT}
            </DialogDescription>
          </div>
          <div className="p-4">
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
            <div className="px-4 pb-6">
              <div className="mb-3 flex items-start justify-between">
                <div>
                  <h2 className="text-base font-semibold">Timer settings</h2>
                  <p className="mt-1 text-xs text-content-secondary">
                    {SAVED_HINT}
                  </p>
                </div>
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
  const sessionCount = useIntervalPrefsStore((s) => s.sessionCount);
  const focusTime = useIntervalPrefsStore((s) => s.focusTime);
  const shortBreakTime = useIntervalPrefsStore((s) => s.shortBreakTime);
  const longBreakTime = useIntervalPrefsStore((s) => s.longBreakTime);

  const setSessionCount = useIntervalPrefsStore((s) => s.setSessionCount);
  const setFocusTime = useIntervalPrefsStore((s) => s.setFocusTime);
  const setShortBreakTime = useIntervalPrefsStore((s) => s.setShortBreakTime);
  const setLongBreakTime = useIntervalPrefsStore((s) => s.setLongBreakTime);

  return (
    <div className="overflow-hidden rounded-xl border border-border/60 bg-card">
      <div className="divide-y divide-border/50">
        {[
          {
            Icon: TimerIcon,
            label: "Focus",
            hint: "Per session",
            value: focusTime,
            set: setFocusTime,
          },
          {
            Icon: Coffee,
            label: "Short break",
            hint: "Between sessions",
            value: shortBreakTime,
            set: setShortBreakTime,
          },
          {
            Icon: Sunset,
            label: "Long break",
            hint: "After a full cycle",
            value: longBreakTime,
            set: setLongBreakTime,
          },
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
      </div>
      <div className="border-t border-border/50 px-4 py-3.5">
        <div className="mb-2.5 flex items-baseline justify-between gap-3">
          <p className="text-sm font-medium">Sessions</p>
          <p className="text-xs text-content-secondary tabular-nums">
            {sessionCount * focusTime} min per cycle
          </p>
        </div>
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
  <div className="flex items-center gap-3 px-4 py-3.5">
    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-content-secondary">
      {icon}
    </span>
    <div className="min-w-0 flex-1">
      <p className="text-sm font-medium leading-none">{label}</p>
      <p className="mt-1 text-xs text-content-secondary">{hint}</p>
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
  <div className="flex shrink-0 items-center gap-0.5 rounded-lg border bg-background p-0.5">
    <Button
      variant="ghost"
      size="icon-sm"
      className="text-content-secondary hover:text-foreground"
      onClick={onDecrement}
    >
      <Minus className="size-3" />
    </Button>
    <span className="min-w-[3rem] text-center text-sm font-medium tabular-nums">
      {value}
      <span className="ml-0.5 text-2xs font-normal text-content-secondary">
        {suffix}
      </span>
    </span>
    <Button
      variant="ghost"
      size="icon-sm"
      className="text-content-secondary hover:text-foreground"
      onClick={onIncrement}
    >
      <Plus className="size-3" />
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
  <div
    role="radiogroup"
    aria-label="Sessions per cycle"
    className="flex gap-0.5 rounded-lg bg-muted/60 p-1"
  >
    {SESSION_OPTIONS.map((n) => (
      <button
        key={n}
        type="button"
        role="radio"
        aria-checked={value === n}
        onClick={() => onChange(n)}
        className={cn(
          "h-7 flex-1 rounded-md text-xs font-medium outline-none transition-colors",
          "focus-visible:ring-2 focus-visible:ring-ring/50",
          value === n
            ? "bg-primary text-primary-foreground shadow-sm"
            : "text-content-secondary hover:text-foreground",
        )}
      >
        {n}
      </button>
    ))}
  </div>
);
