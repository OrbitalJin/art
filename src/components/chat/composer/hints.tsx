import { cn } from "@/lib/utils";

const HintKey: React.FC<{ keys: string; label: string }> = ({
  keys,
  label,
}) => {
  const keysClassName = cn(
    "rounded-[3px] border border-border/60 px-1 py-px",
    "font-mono text-3xs leading-[0.8125rem] text-muted-foreground/55",
  );

  return (
    <span className="flex items-center gap-1">
      <kbd className={keysClassName}>{keys}</kbd>
      <span>{label}</span>
    </span>
  );
};

/**
 * Sits on the same line as the placeholder, pinned to the right of the field,
 * so the empty composer still says what it can take without adding a row.
 */
export const ComposerHints: React.FC = () => (
  <div
    aria-hidden
    className={cn(
      "pointer-events-none absolute right-4 top-[15px] hidden items-center gap-3 sm:flex",
      "text-2xs leading-4 text-muted-foreground/45",
    )}
  >
    <HintKey keys="?" label="quick" />
    <HintKey keys="/" label="commands" />
    <HintKey keys="@" label="stash" />
    <HintKey keys="#" label="journal" />
  </div>
);
