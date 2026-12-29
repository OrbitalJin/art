import { cn } from "@/lib/utils";
import type { AccessModeTone } from "@/lib/store/session/types";

interface RadioOptionProps {
  label: string;
  description: string;
  selected: boolean;
  onSelect: () => void;
  /** Access modes carry a per-mode tone; plain options use the primary tint. */
  tone?: AccessModeTone;
}

export const RadioOption: React.FC<RadioOptionProps> = ({
  label,
  description,
  selected,
  onSelect,
  tone,
}) => {
  const optionClasses = cn(
    "flex w-full cursor-pointer items-start gap-3 px-4 py-3.5 text-left",
    "outline-none transition-colors duration-150",
    "hover:bg-muted/40 focus-visible:bg-muted/40",
    selected && (tone ? tone.fill : "bg-primary/5"),
  );

  const indicatorClasses = cn(
    "mt-0.5 flex size-3.5 shrink-0 items-center justify-center rounded-full border",
    "transition-colors duration-150",
    selected
      ? (tone ? tone.dot : "border-primary bg-primary")
      : "border-muted-foreground/40",
  );

  const labelClasses = cn(
    "text-sm font-medium",
    selected ? "text-foreground" : "text-content-secondary",
  );

  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={optionClasses}
    >
      <span className={indicatorClasses}>
        {selected && <span className="size-1.5 rounded-full bg-background" />}
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className={labelClasses}>{label}</span>
        <span className="text-xs text-content-secondary">{description}</span>
      </span>
    </button>
  );
};
