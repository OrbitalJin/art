import { useState } from "react";
import {
  ChevronDown,
  Eye,
  LockOpen,
  ShieldAlert,
  type LucideIcon,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { recordScopeEvent } from "@/lib/store/session/commands";
import {
  ACCESS_MODE_DESCRIPTIONS,
  ACCESS_MODE_TONES,
  ACCESS_MODES,
  accessModeLabel,
  type AccessMode,
} from "@/lib/store/session/types";
import { cn } from "@/lib/utils";
import { ReadoutButton } from "./readout-button";

const ACCESS_ICONS: Record<AccessMode, LucideIcon> = {
  readonly: Eye,
  confirm: ShieldAlert,
  autonomous: LockOpen,
};

interface Props {
  sessionId: string;
  mode: AccessMode;
  disabled?: boolean;
}

/** The composer's access-mode picker: what the agent may do without asking. */
export const AccessControl: React.FC<Props> = ({
  sessionId,
  mode,
  disabled,
}) => {
  const [open, setOpen] = useState(false);
  const setAccessMode = useSessionIndex((state) => state.setAccessMode);
  const label = accessModeLabel(mode);
  const tone = ACCESS_MODE_TONES[mode];
  const Icon = ACCESS_ICONS[mode];

  const onSelect = (next: AccessMode) => {
    if (next === mode) return;
    setAccessMode(sessionId, next);
    recordScopeEvent(sessionId, {
      kind: "access",
      title: `Access set to ${accessModeLabel(next)}`,
    });
  };

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        disabled={disabled}
        render={
          <ReadoutButton
            label={`Access: ${label}. Change access mode`}
            aria-haspopup="menu"
          />
        }
      >
        <Icon
          strokeWidth={1.75}
          className={cn("size-3 shrink-0", tone.text)}
          aria-hidden
        />
        <span className="max-w-[30vw] truncate sm:max-w-[14rem]">{label}</span>
        <ChevronDown
          strokeWidth={2}
          className={cn(
            "size-3 shrink-0 text-content-secondary transition-transform duration-150",
            open && "rotate-180",
          )}
          aria-hidden
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        side="top"
        sideOffset={4}
        className="w-72 rounded-xl p-1.5"
      >
        <DropdownMenuGroup className="flex flex-col gap-1">
          <DropdownMenuLabel className="px-2.5 pb-1 pt-1.5">
            Access control
          </DropdownMenuLabel>
          {ACCESS_MODES.map((entryMode) => {
            const selected = entryMode === mode;
            const EntryIcon = ACCESS_ICONS[entryMode];

            return (
              <DropdownMenuItem
                key={entryMode}
                onClick={() => onSelect(entryMode)}
                className={cn(
                  "flex items-start gap-2 rounded-lg px-2.5 py-2",
                  selected && "bg-accent",
                )}
              >
                <EntryIcon
                  strokeWidth={1.75}
                  className={cn(
                    "mt-0.5 size-3.5 shrink-0",
                    ACCESS_MODE_TONES[entryMode].text,
                  )}
                  aria-hidden
                />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex items-center gap-1.5 text-xs font-medium leading-tight text-foreground">
                    {accessModeLabel(entryMode)}
                  </span>
                  <span className="text-[10px] leading-snug text-content-secondary">
                    {ACCESS_MODE_DESCRIPTIONS[entryMode]}
                  </span>
                </span>
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
