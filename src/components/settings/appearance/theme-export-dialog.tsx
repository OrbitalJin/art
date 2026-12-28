import { useMemo, useState } from "react";
import { Check, Copy, Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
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
import { exportThemeFile } from "@/lib/theme/files";
import { exportThemeJson } from "@/lib/theme/io";
import type { Theme } from "@/lib/theme/types";
import { ThemeGlobe } from "./theme-visuals";

interface Props {
  theme: Theme | null;
  onOpenChange: (open: boolean) => void;
}

export const ThemeExportDialog = ({ theme, onOpenChange }: Props) => {
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);

  const json = useMemo(() => (theme ? exportThemeJson(theme) : ""), [theme]);

  const close = (next: boolean) => {
    if (!next) setCopied(false);
    onOpenChange(next);
  };

  const copy = async () => {
    try {
      await writeText(json);
      setCopied(true);
      toast.success("Theme JSON copied to your clipboard");
    } catch {
      toast.error("Could not copy the theme JSON.");
    }
  };

  const save = async () => {
    if (!theme) return;
    setSaving(true);
    try {
      if (await exportThemeFile(theme)) toast.success("Theme exported");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not export that theme.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={theme !== null} onOpenChange={close}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Export “{theme?.name ?? ""}”</DialogTitle>
          <DialogDescription>
            Copy the JSON to share it, or save it as an
            {" "}
            <span className="font-mono text-foreground">.art-theme.json</span>
            {" "}
            file.
          </DialogDescription>
        </DialogHeader>

        {theme ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <ThemeGlobe tokens={theme.light} />
              <ThemeGlobe tokens={theme.dark} />
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-foreground">
                  {theme.name}
                </p>
                {theme.description ? (
                  <p className="truncate text-2xs text-content-secondary">
                    {theme.description}
                  </p>
                ) : null}
              </div>
            </div>

            <Textarea
              readOnly
              value={json}
              spellCheck={false}
              aria-label="Theme JSON"
              onFocus={(event) => event.currentTarget.select()}
              className="field-sizing-fixed h-60 max-h-[50vh] resize-none overflow-auto font-mono text-2xs"
            />
          </div>
        ) : null}

        <DialogFooter>
          <Button variant="ghost" onClick={() => close(false)}>
            Close
          </Button>
          <Button variant="outline" onClick={copy} disabled={!theme}>
            {copied ? <Check /> : <Copy />}
            {copied ? "Copied" : "Copy JSON"}
          </Button>
          <Button onClick={save} disabled={saving || !theme}>
            {saving ? <Loader2 className="animate-spin" /> : <Download />}
            Save file
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
