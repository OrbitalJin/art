import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SHARD_KINDS, type Shard, type ShardKind } from "@/lib/memory/types";
import { IMPORTANCE_LABELS, KIND_LABELS, KIND_OPTIONS } from "./labels";
import {
  emptyForm,
  formFromItem,
  validateForm,
  type MemoryFormValues,
} from "./form";

const IMPORTANCE_OPTIONS: { value: string; label: string }[] = [
  { value: "1", label: IMPORTANCE_LABELS[1] },
  { value: "2", label: IMPORTANCE_LABELS[2] },
  { value: "3", label: IMPORTANCE_LABELS[3] },
];

const isKind = (value: string): value is ShardKind =>
  SHARD_KINDS.includes(value as ShardKind);

interface MemoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When present the dialog edits that item instead of creating one. */
  item?: Shard | null;
  prefill?: string;
  /** Returns a readable error, or null when the save succeeded. */
  onSubmit: (values: MemoryFormValues) => string | null;
}

export const MemoryDialog = ({
  open,
  onOpenChange,
  item,
  prefill = "",
  onSubmit,
}: MemoryDialogProps) => {
  const [values, setValues] = useState<MemoryFormValues>(() =>
    item ? formFromItem(item) : emptyForm(prefill)
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    // Opening the dialog is the external event that seeds its form; resetting
    // here is intentional, not a render-derived value.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setValues(item ? formFromItem(item) : emptyForm(prefill));
    setError(null);
  }, [open, item, prefill]);

  const set = <K extends keyof MemoryFormValues>(
    key: K,
    value: MemoryFormValues[K]
  ) => setValues((current) => ({ ...current, [key]: value }));

  const handleSubmit = () => {
    const invalid = validateForm(values);
    if (invalid) {
      setError(invalid);
      return;
    }
    const failure = onSubmit(values);
    if (failure) {
      setError(failure);
      return;
    }
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 p-0 sm:max-w-xl">
        <DialogHeader className="border-b border-border/50 px-4 py-3">
          <DialogTitle>{item ? "Edit shard" : "Add a shard"}</DialogTitle>
          <DialogDescription>
            {item
              ? "Change the wording or details. Art uses this the next time it is relevant."
              : "One small, durable statement. Art will only use it when it is relevant."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3 px-4 py-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="memory-statement">Statement</Label>
            <Textarea
              id="memory-statement"
              value={values.statement}
              onChange={(event) => set("statement", event.target.value)}
              placeholder="Lives in Manila."
              aria-invalid={error === "A shard needs a statement." || undefined}
              autoFocus
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="memory-kind">Kind</Label>
              <Select
                value={values.kind}
                items={KIND_OPTIONS}
                onValueChange={(value) => {
                  if (typeof value === "string" && isKind(value))
                    set("kind", value);
                }}
              >
                <SelectTrigger id="memory-kind" className="w-full">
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
              <Label htmlFor="memory-importance">Importance</Label>
              <Select
                value={String(values.importance)}
                items={IMPORTANCE_OPTIONS}
                onValueChange={(value) => {
                  if (value === "1" || value === "2" || value === "3") {
                    set("importance", Number(value) as 1 | 2 | 3);
                  }
                }}
              >
                <SelectTrigger id="memory-importance" className="w-full">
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
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="memory-detail">Detail</Label>
            <Textarea
              id="memory-detail"
              value={values.detail}
              onChange={(event) => set("detail", event.target.value)}
              placeholder="Optional context, kept short."
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="memory-subject">Subject</Label>
              <Input
                id="memory-subject"
                value={values.subject}
                onChange={(event) => set("subject", event.target.value)}
                placeholder="Manila"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="memory-tags">Tags</Label>
              <Input
                id="memory-tags"
                value={values.tags}
                onChange={(event) => set("tags", event.target.value)}
                placeholder="home, food"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="memory-expires">Expires</Label>
            <Input
              id="memory-expires"
              type="date"
              value={values.expires}
              onChange={(event) => set("expires", event.target.value)}
              aria-invalid={
                error === "Use a valid date for the expiry." || undefined
              }
            />
            <p className="text-xs text-muted-foreground">
              Optional, for events. Leave empty for a shard that stays.
            </p>
          </div>

          {error ? (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          ) : null}
        </div>

        <DialogFooter className="border-t border-border/50 px-4 py-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="button" onClick={handleSubmit}>
            {item ? "Save changes" : "Add shard"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
