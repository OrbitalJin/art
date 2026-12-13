import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const Hint: React.FC<{ keys: string; label: string }> = ({ keys, label }) => (
  <span className="flex items-center gap-1.5">
    <kbd className="rounded-md border border-border/50 bg-muted/40 px-1.5 py-px font-mono text-[10px] text-muted-foreground/70">
      {keys}
    </kbd>
    <span>{label}</span>
  </span>
);

export const EditBox: React.FC<{
  draft: string;
  enterKeySends: boolean;
  textAreaRef: React.RefObject<HTMLTextAreaElement | null>;
  onChange: (value: string) => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onCancel: () => void;
  onSave: () => void;
}> = ({
  draft,
  enterKeySends,
  textAreaRef,
  onChange,
  onKeyDown,
  onCancel,
  onSave,
}) => {
  const containerClasses = cn(
    "flex flex-col overflow-hidden rounded-2xl border border-border/50 bg-card/60",
    "shadow-sm transition-all duration-200 hover:border-border",
    "focus-within:border-ring/40 focus-within:ring-4 focus-within:ring-ring/10",
  );

  const textareaClasses = cn(
    "max-h-[250px] min-h-[80px] resize-none border-0 bg-transparent! shadow-none lg:max-h-[400px]",
    "px-4 pt-3.5 pb-1 text-sm leading-relaxed text-foreground/90",
    "placeholder:text-muted-foreground/50 focus-visible:ring-0",
  );

  const handleFocus = (event: React.FocusEvent<HTMLTextAreaElement>) => {
    const end = event.currentTarget.value.length;
    event.currentTarget.setSelectionRange(end, end);
  };

  return (
    <div className="w-full max-w-2xl">
      <div className={containerClasses}>
        <Textarea
          autoFocus
          ref={textAreaRef}
          value={draft}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Edit message…"
          className={textareaClasses}
          onKeyDown={onKeyDown}
          onFocus={handleFocus}
        />

        <div className="flex items-center justify-between gap-3 px-3 pt-1 pb-2.5">
          <div className="flex items-center gap-3 text-[11px] text-muted-foreground/60">
            <Hint keys="Esc" label="cancel" />
            <Hint
              keys={enterKeySends ? "Enter" : "Shift + Enter"}
              label="save"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={onCancel}
              className="h-7 rounded-lg text-xs text-muted-foreground hover:text-foreground"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={onSave}
              disabled={!draft.trim()}
              className="h-7 rounded-lg text-xs"
            >
              Save
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
