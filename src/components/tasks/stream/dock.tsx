import { useState } from "react";
import { ArrowUp, Folder, Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Props {
  projectLabel: string;
  onSubmit: (title: string) => void;
  onOpenForm: () => void;
}

const HintKey: React.FC<{ keys: string; label: string }> = ({
  keys,
  label,
}) => (
  <span className="flex items-center gap-1">
    <kbd className="rounded-[3px] border border-border/60 px-1 py-px font-mono text-[9px] leading-[13px] text-muted-foreground/55">
      {keys}
    </kbd>
    <span>{label}</span>
  </span>
);

/**
 * One line in, a task out. The same closed card as the chat composer, without
 * attachments or a model readout.
 */
export const TaskDock: React.FC<Props> = ({
  projectLabel,
  onSubmit,
  onOpenForm,
}) => {
  const [value, setValue] = useState("");
  const canSubmit = value.trim().length > 0;

  const submit = () => {
    if (!canSubmit) return;
    onSubmit(value);
    setValue("");
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key !== "Enter") return;

    event.preventDefault();

    // Return adds; Shift+Return opens the full form.
    if (event.shiftKey) {
      onOpenForm();
      return;
    }

    submit();
  };

  return (
    <div className="w-full shrink-0 pb-1">
      <div
        className={cn(
          "flex flex-col overflow-hidden rounded-[10px] border border-border/70",
          "bg-[color-mix(in_oklab,var(--card)_74%,var(--background))]",
          "shadow-sm shadow-black/10 transition-colors focus-within:border-border",
        )}
      >
        <div className="relative px-3 pb-2 pt-3">
          <input
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Add a task…"
            aria-label="Add a task"
            className="w-full bg-transparent text-[13px] text-foreground outline-none placeholder:text-muted-foreground/45"
          />
          {value.length === 0 ? (
            <div
              aria-hidden
              className="pointer-events-none absolute right-4 top-[13px] hidden items-center gap-3 text-[10px] leading-4 text-muted-foreground/45 sm:flex"
            >
              <HintKey keys="↵" label="add" />
              <HintKey keys="⇧↵" label="open the form" />
            </div>
          ) : null}
        </div>

        <div className="flex items-center justify-between gap-2 px-2 pb-1.5">
          <div className="flex min-w-0 items-center gap-0.5 text-[10.5px] text-muted-foreground/70">
            <span className="flex items-center gap-1 px-1">
              <Inbox strokeWidth={1.75} className="size-3" />
              Backlog
            </span>
            <span aria-hidden className="h-3 w-px bg-border/60" />
            <span className="flex min-w-0 items-center gap-1 px-1">
              <Folder strokeWidth={1.75} className="size-3" />
              <span className="truncate">{projectLabel}</span>
            </span>
          </div>

          <Button
            type="button"
            size="icon"
            aria-label="Add task"
            disabled={!canSubmit}
            onClick={submit}
            className="size-7 shrink-0 rounded-full"
          >
            <ArrowUp strokeWidth={2.25} className="size-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
};
