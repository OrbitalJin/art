import { cn } from "@/lib/utils";

const HintKey: React.FC<{ keys: string; label: string }> = ({
  keys,
  label,
}) => {
  const keysClassName = cn(
    "rounded-sm border border-border px-1 py-px",
    "font-mono text-3xs leading-[0.8125rem] text-content-secondary",
  );

  return (
    <span className="flex items-center gap-1">
      <kbd className={keysClassName}>{keys}</kbd>
      <span>{label}</span>
    </span>
  );
};

/** Inline on the placeholder line, pinned to the right edge of the field. */
export const ComposerHints: React.FC = () => (
  <div
    aria-hidden
    className={cn(
      "pointer-events-none absolute right-3 top-[13px] flex items-center gap-3",
      "text-[10px] leading-4 text-content-secondary",
    )}
  >
    <HintKey keys="/" label="commands" />
    <HintKey keys="@" label="stash" />
    <HintKey keys="#" label="journal" />
  </div>
);
