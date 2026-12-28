import { useState } from "react";
import { ClipboardPaste, Loader2, Upload } from "lucide-react";
import { readText } from "@tauri-apps/plugin-clipboard-manager";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { pickThemeFile } from "@/lib/theme/files";
import { parseThemeJson } from "@/lib/theme/io";
import type { Theme } from "@/lib/theme/types";
import { cn } from "@/lib/utils";
import { ThemeGlobe } from "./theme-visuals";

const MAX_DROP_BYTES = 1024 * 1024;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImport: (theme: Theme) => void;
}

const message = (error: unknown): string =>
  error instanceof Error ? error.message : "That theme could not be read.";

const fileStem = (name: string): string =>
  name.replace(/\.[^.]+$/, "").replace(/\.art-theme$/i, "") ||
  "Imported theme";

export const ThemeImportDialog = ({ open, onOpenChange, onImport }: Props) => {
  const [candidate, setCandidate] = useState<Theme | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"file" | "paste" | null>(null);
  const [dragging, setDragging] = useState(false);

  const close = (next: boolean) => {
    if (!next) {
      setCandidate(null);
      setError(null);
      setDragging(false);
    }
    onOpenChange(next);
  };

  const importFile = async () => {
    setBusy("file");
    setError(null);
    try {
      const file = await pickThemeFile();
      if (!file) return;
      setCandidate(null);
      const parsed = parseThemeJson(file.text, file.name);
      setCandidate(parsed);
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(null);
    }
  };

  const importDropped = async (file: File) => {
    if (file.size > MAX_DROP_BYTES) {
      throw new Error("That theme file is larger than 1 MB.");
    }
    const parsed = parseThemeJson(await file.text(), fileStem(file.name));
    setCandidate(parsed);
  };

  const pasteFromClipboard = async () => {
    setBusy("paste");
    setError(null);
    try {
      const text = await readText();
      if (!text?.trim()) {
        setCandidate(null);
        setError("Your clipboard is empty.");
        return;
      }
      setCandidate(parseThemeJson(text));
    } catch (err) {
      setCandidate(null);
      setError(message(err));
    } finally {
      setBusy(null);
    }
  };

  const confirm = () => {
    if (!candidate) return;
    onImport(candidate);
    close(false);
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add a theme</DialogTitle>
          <DialogDescription>
            Import an exported Art theme from a file, or paste one from your
            clipboard.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={importFile}
            disabled={busy !== null}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              setError(null);
              const file = event.dataTransfer.files[0];
              if (file) {
                setCandidate(null);
                void importDropped(file).catch((err) =>
                  setError(message(err)),
                );
              }
            }}
            className={cn(
              "flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border border-dashed border-border bg-card px-4 py-6 text-center transition-colors hover:border-ring hover:bg-accent disabled:pointer-events-none disabled:opacity-60",
              dragging && "border-ring bg-accent",
            )}
          >
            <span className="flex size-8 items-center justify-center rounded-lg bg-muted text-foreground">
              {busy === "file" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Upload className="size-4" />
              )}
            </span>
            <span className="text-xs font-medium">
              {dragging ? "Drop to import" : "Import a theme file"}
            </span>
            <span className="text-2xs text-content-secondary">
              .art-theme.json, or drag one here
            </span>
          </button>

          <Button
            variant="outline"
            onClick={pasteFromClipboard}
            disabled={busy !== null}
          >
            {busy === "paste" ? (
              <Loader2 className="animate-spin" />
            ) : (
              <ClipboardPaste />
            )}
            Paste from clipboard
          </Button>

          {candidate ? (
            <div className="flex items-center gap-2.5 rounded-lg border border-border bg-card p-2.5">
              <ThemeGlobe tokens={candidate.light} />
              <ThemeGlobe tokens={candidate.dark} />
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-foreground">
                  {candidate.name}
                </p>
                <p className="truncate text-2xs text-content-secondary">
                  {candidate.description ?? "Light and dark palettes ready"}
                </p>
              </div>
            </div>
          ) : null}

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
          <Button onClick={confirm} disabled={!candidate}>
            Import theme
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
