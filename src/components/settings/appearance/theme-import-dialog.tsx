import { useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { pickThemeFile } from "@/lib/theme/files";
import { parseThemeSource } from "@/lib/theme/io";
import type { Theme } from "@/lib/theme/types";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImport: (theme: Theme) => void;
}

export const ThemeImportDialog = ({ open, onOpenChange, onImport }: Props) => {
  const [source, setSource] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const close = (next: boolean) => {
    if (!next) {
      setError(null);
      setSource("");
    }
    onOpenChange(next);
  };

  const run = async (task: () => Promise<Theme>) => {
    setBusy(true);
    setError(null);
    try {
      const theme = await task();
      onImport(theme);
      close(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "That theme could not be read.",
      );
    } finally {
      setBusy(false);
    }
  };

  const importFile = async () => {
    setBusy(true);
    setError(null);
    try {
      const file = await pickThemeFile();
      if (!file) return;
      onImport(parseThemeSource(file.text, file.name));
      close(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "That theme could not be read.",
      );
    } finally {
      setBusy(false);
    }
  };

  const importText = () =>
    run(async () => parseThemeSource(source, "Imported theme"));

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add a theme</DialogTitle>
          <DialogDescription>
            Import an exported Art theme or paste CSS from tweakcn.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={importFile}
            disabled={busy}
            className="flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border border-dashed border-border bg-card/30 px-4 py-6 text-center transition-colors hover:border-ring hover:bg-card/60 disabled:pointer-events-none disabled:opacity-60"
          >
            <span className="flex size-8 items-center justify-center rounded-lg bg-muted text-foreground">
              {busy ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Upload className="size-4" />
              )}
            </span>
            <span className="text-xs font-medium">Import a theme file</span>
            <span className="text-[10px] text-muted-foreground">
              Art JSON or tweakcn CSS
            </span>
          </button>

          <div className="flex items-center gap-2 text-[10px] tracking-wide text-muted-foreground uppercase">
            <span className="h-px flex-1 bg-border/70" />
            or paste
            <span className="h-px flex-1 bg-border/70" />
          </div>

          <Textarea
            value={source}
            onChange={(event) => {
              setSource(event.target.value);
              setError(null);
            }}
            spellCheck={false}
            placeholder={
              ":root {\n  --background: oklch(0.98 0.01 220);\n  --primary: oklch(0.62 0.13 218);\n}\n.dark {\n  ...\n}"
            }
            className="min-h-28 resize-y font-mono text-[11px]"
          />

          {error ? (
            <p className="rounded-md bg-destructive/10 px-2.5 py-1.5 text-xs text-destructive">
              {error}
            </p>
          ) : null}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => close(false)}>
            Cancel
          </Button>
          <Button
            onClick={importText}
            disabled={busy || source.trim().length === 0}
          >
            Import theme
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
