import { useMemo, useState } from "react";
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
import { Textarea } from "@/components/ui/textarea";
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

type ParseResult = { theme: Theme } | { error: string };

const message = (error: unknown): string =>
  error instanceof Error ? error.message : "That theme could not be read.";

const fileStem = (name: string): string =>
  name.replace(/\.[^.]+$/, "").replace(/\.art-theme$/i, "") ||
  "Imported theme";

export const ThemeImportDialog = ({ open, onOpenChange, onImport }: Props) => {
  const [source, setSource] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"file" | "paste" | null>(null);
  const [dragging, setDragging] = useState(false);

  // Parsing is pure and cheap, so the preview can track the text as it changes.
  const parsed = useMemo<ParseResult | null>(() => {
    if (!source.trim()) return null;
    try {
      return { theme: parseThemeJson(source) };
    } catch (err) {
      return { error: message(err) };
    }
  }, [source]);

  const preview = parsed && "theme" in parsed ? parsed.theme : null;
  const shownError =
    error ?? (parsed && "error" in parsed ? parsed.error : null);

  const close = (next: boolean) => {
    if (!next) {
      setSource("");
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
      onImport(parseThemeJson(file.text, file.name));
      close(false);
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
    onImport(parseThemeJson(await file.text(), fileStem(file.name)));
    close(false);
  };

  const pasteFromClipboard = async () => {
    setBusy("paste");
    setError(null);
    try {
      const text = await readText();
      if (!text?.trim()) {
        setError("Your clipboard is empty.");
        return;
      }
      setSource(text);
    } catch {
      setError("Could not read from the clipboard.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add a theme</DialogTitle>
          <DialogDescription>
            Import an exported Art theme from a file, or paste its JSON.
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
              const file = event.dataTransfer.files[0];
              if (file) void importDropped(file).catch((err) => setError(message(err)));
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
            <span className="text-2xs text-muted-foreground">
              .art-theme.json, or drag one here
            </span>
          </button>

          <div className="flex items-center gap-2 text-2xs tracking-wide text-muted-foreground uppercase">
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
            placeholder={'{\n  "format": "art-theme",\n  "version": 1,\n  "name": "Mocha Mousse",\n  "light": { … },\n  "dark": { … }\n}'}
            className="field-sizing-fixed h-28 max-h-56 resize-y overflow-auto font-mono text-2xs"
          />

          <Button
            variant="outline"
            size="sm"
            onClick={pasteFromClipboard}
            disabled={busy !== null}
            className="self-start"
          >
            {busy === "paste" ? (
              <Loader2 className="animate-spin" />
            ) : (
              <ClipboardPaste />
            )}
            Paste from clipboard
          </Button>

          {preview ? (
            <div className="flex items-center gap-2.5 rounded-lg border border-border bg-card p-2.5">
              <ThemeGlobe tokens={preview.light} />
              <ThemeGlobe tokens={preview.dark} />
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-foreground">
                  {preview.name}
                </p>
                <p className="truncate text-2xs text-muted-foreground">
                  {preview.description ?? "Light and dark palettes ready"}
                </p>
              </div>
            </div>
          ) : null}

          {shownError ? (
            <p className="rounded-md bg-destructive/10 px-2.5 py-1.5 text-xs text-destructive">
              {shownError}
            </p>
          ) : null}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => close(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              if (preview) {
                onImport(preview);
                close(false);
              }
            }}
            disabled={!preview}
          >
            Import theme
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
