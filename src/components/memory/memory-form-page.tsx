import { useState } from "react";
import { ArrowLeft, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { SHARD_KINDS, type Shard, type ShardKind } from "@/lib/memory/types";
import { emptyForm, formFromItem, validateForm, type MemoryFormValues } from "./form";
import { IMPORTANCE_LABELS, KIND_LABELS, KIND_OPTIONS } from "./labels";

const IMPORTANCE_OPTIONS: { value: string; label: string }[] = [
  { value: "1", label: IMPORTANCE_LABELS[1] },
  { value: "2", label: IMPORTANCE_LABELS[2] },
  { value: "3", label: IMPORTANCE_LABELS[3] },
];

const isKind = (value: string): value is ShardKind =>
  SHARD_KINDS.includes(value as ShardKind);

const labelClassName =
  "font-mono text-[9.5px] font-normal tracking-[0.01em] text-muted-foreground/60";
const lineFieldClassName =
  "h-8 rounded-none border-x-0 border-t-0 border-b border-border/60 bg-transparent px-0 pb-1 pt-0 text-[12.5px] tracking-[-0.003em] text-foreground shadow-none outline-none transition-colors placeholder:text-muted-foreground/45 focus-visible:border-foreground/35 focus-visible:ring-0 md:text-[12.5px] dark:border-border/60 dark:bg-transparent dark:hover:bg-transparent dark:focus-visible:border-foreground/35";
const lineTextareaClassName =
  "min-h-0 resize-none rounded-none border-x-0 border-t-0 border-b border-border/60 bg-transparent px-0 py-0 text-[12px] leading-[1.62] tracking-[0.001em] text-foreground/85 shadow-none outline-none transition-colors placeholder:text-muted-foreground/45 focus-visible:border-foreground/35 focus-visible:ring-0 md:text-[12px] dark:border-border/60 dark:bg-transparent dark:focus-visible:border-foreground/35";
const lineFieldStyle = { borderWidth: "0 0 1px", borderRadius: 0 } as const;

interface MemoryFormPageProps {
  /** When present the page edits that memory instead of creating one. */
  item?: Shard | null;
  prefill?: string;
  onBack: () => void;
  onClose: () => void;
  /** Returns a readable error, or null when the save succeeded. */
  onSubmit: (values: MemoryFormValues) => string | null;
}

/**
 * The add/edit page inside the Memory dialog. It replaces the browser pane
 * rather than opening a second dialog, so the whole flow stays in one surface.
 */
export const MemoryFormPage = ({
  item,
  prefill = "",
  onBack,
  onClose,
  onSubmit,
}: MemoryFormPageProps) => {
  const [values, setValues] = useState<MemoryFormValues>(() =>
    item ? formFromItem(item) : emptyForm(prefill),
  );
  const [error, setError] = useState<string | null>(null);

  const set = <K extends keyof MemoryFormValues>(
    key: K,
    value: MemoryFormValues[K],
  ) => setValues((current) => ({ ...current, [key]: value }));

  const handleSubmit = () => {
    const invalid = validateForm(values);
    if (invalid) {
      setError(invalid);
      return;
    }
    const failure = onSubmit(values);
    if (failure) setError(failure);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-[52px] flex-none items-center pr-2 pl-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to memory"
          className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[12px] font-[500] text-muted-foreground/80 outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <ArrowLeft className="size-3.5" strokeWidth={1.75} />
          Memory
        </button>
        <span aria-hidden className="mx-2 h-3.5 w-px flex-none bg-border/80" />
        <span className="text-[13px] font-[580] tracking-[-0.012em] text-foreground">
          {item ? "Edit memory" : "Add memory"}
        </span>
        <button
          type="button"
          aria-label="Close memory"
          onClick={onClose}
          className="ml-auto inline-flex size-7 flex-none items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <X className="size-3.5" strokeWidth={1.75} />
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6 pt-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="mx-auto flex w-full max-w-[468px] flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Label htmlFor="memory-statement" className={labelClassName}>
              Statement
            </Label>
            <Textarea
              id="memory-statement"
              rows={1}
              value={values.statement}
              onChange={(event) => set("statement", event.target.value)}
              placeholder="Lives in Manila."
              aria-invalid={
                error === "A shard needs a statement." || undefined
              }
              autoFocus
              style={lineFieldStyle}
              className="min-h-[56px] resize-none rounded-none border-x-0 border-t-0 border-b border-border/60 bg-transparent px-0 py-0 text-[18px] font-[540] leading-[1.38] tracking-[-0.015em] text-foreground shadow-none outline-none transition-colors placeholder:text-muted-foreground/35 focus-visible:border-foreground/35 focus-visible:ring-0 md:text-[18px] dark:border-border/60 dark:bg-transparent dark:focus-visible:border-foreground/35"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="memory-detail" className={labelClassName}>
              Detail
            </Label>
            <Textarea
              id="memory-detail"
              rows={1}
              value={values.detail}
              onChange={(event) => set("detail", event.target.value)}
              placeholder="Optional context, kept short."
              style={lineFieldStyle}
              className={`min-h-[44px] ${lineTextareaClassName}`}
            />
          </div>

          <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="memory-kind" className={labelClassName}>
                Kind
              </Label>
              <Select
                value={values.kind}
                items={KIND_OPTIONS}
                onValueChange={(value) => {
                  if (typeof value === "string" && isKind(value))
                    set("kind", value);
                }}
              >
                <SelectTrigger
                  id="memory-kind"
                  style={lineFieldStyle}
                  className={`w-full ${lineFieldClassName}`}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {KIND_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {KIND_LABELS[option.value]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="memory-importance" className={labelClassName}>
                Importance
              </Label>
              <Select
                value={String(values.importance)}
                items={IMPORTANCE_OPTIONS}
                onValueChange={(value) => {
                  if (value === "1" || value === "2" || value === "3") {
                    set("importance", Number(value) as 1 | 2 | 3);
                  }
                }}
              >
                <SelectTrigger
                  id="memory-importance"
                  style={lineFieldStyle}
                  className={`w-full ${lineFieldClassName}`}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {IMPORTANCE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="memory-subject" className={labelClassName}>
                Subject
              </Label>
              <Input
                id="memory-subject"
                value={values.subject}
                onChange={(event) => set("subject", event.target.value)}
                placeholder="Manila"
                style={lineFieldStyle}
                className={lineFieldClassName}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="memory-tags" className={labelClassName}>
                Tags
              </Label>
              <Input
                id="memory-tags"
                value={values.tags}
                onChange={(event) => set("tags", event.target.value)}
                placeholder="home, food"
                style={lineFieldStyle}
                className={lineFieldClassName}
              />
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="memory-expires" className={labelClassName}>
                Expires
              </Label>
              <Input
                id="memory-expires"
                type="date"
                value={values.expires}
                onChange={(event) => set("expires", event.target.value)}
                aria-invalid={
                  error === "Use a valid date for the expiry." || undefined
                }
                style={lineFieldStyle}
                className={lineFieldClassName}
              />
              <p className="text-[10.8px] leading-relaxed text-muted-foreground/55">
                Optional, for events. Leave empty for a memory that stays.
              </p>
            </div>
          </div>

          {error ? (
            <p role="alert" className="text-[11px] leading-relaxed text-destructive">
              {error}
            </p>
          ) : null}
        </div>
      </div>

      <footer className="flex h-[46px] flex-none items-center justify-between gap-4 border-t border-border/60 bg-background/20 px-5">
        <span className="hidden font-mono text-[9.2px] tracking-[0.02em] text-muted-foreground/50 sm:inline">
          esc back
        </span>
        <div className="ml-auto flex items-center gap-4">
          <button
            type="button"
            onClick={onBack}
            className="rounded-sm px-1.5 py-1 text-[11.5px] font-[500] text-muted-foreground/80 outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="inline-flex h-7 items-center rounded-md bg-primary px-3 text-[11.5px] font-[560] tracking-[-0.003em] text-primary-foreground outline-none transition-colors hover:bg-primary/85 focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            {item ? "Save changes" : "Add memory"}
          </button>
        </div>
      </footer>
    </div>
  );
};
