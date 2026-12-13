// appearance-setting-tab.tsx
import { useCallback, useState } from "react";
import { Plus, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Switch } from "@/components/ui/switch";
import { ThemeCard } from "@/components/settings/appearance/theme-card";
import { ThemeEditor } from "@/components/settings/appearance/theme-editor";
import { ThemeImportDialog } from "@/components/settings/appearance/theme-import-dialog";
import { ModePicker } from "@/components/settings/appearance/theme-visuals";
import { useTheme } from "@/contexts/theme-context";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { resolveIsDark } from "@/lib/theme/css";
import { duplicateTheme, newThemeDraft } from "@/lib/theme/catalog";
import { exportThemeFile } from "@/lib/theme/files";
import type { Theme } from "@/lib/theme/types";
import { cn } from "@/lib/utils";
import {
  SettingRow,
  SettingsCard,
  SettingsPage,
  SettingsSection,
} from "./settings-layout";

const Segmented = <T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) => (
  <div
    role="radiogroup"
    aria-label={label}
    className="flex items-center rounded-lg bg-muted/50 p-0.5 ring-1 ring-border/60"
  >
    {options.map((option) => (
      <button
        key={option.value}
        type="button"
        role="radio"
        aria-checked={option.value === value}
        onClick={() => onChange(option.value)}
        className={cn(
          "h-7 cursor-pointer rounded-md px-3 text-xs whitespace-nowrap outline-none",
          "transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring/50",
          option.value === value
            ? "bg-background text-foreground shadow-sm ring-1 ring-border/60"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        {option.label}
      </button>
    ))}
  </div>
);

const FONT_SIZE_OPTIONS = [
  { value: "small" as const, label: "Small" },
  { value: "medium" as const, label: "Medium" },
  { value: "large" as const, label: "Large" },
];

const RADIUS_OPTIONS = [
  { value: "none" as const, label: "None" },
  { value: "small" as const, label: "Small" },
  { value: "medium" as const, label: "Medium" },
  { value: "large" as const, label: "Large" },
];

export const AppearanceSettingTab = () => {
  const {
    mode,
    setMode,
    themeId,
    setThemeId,
    activeTheme,
    themes,
    saveTheme,
    importTheme,
    deleteTheme,
  } = useTheme();

  const fontSize = useSettingsStore((state) => state.fontSize);
  const setFontSize = useSettingsStore((state) => state.setFontSize);
  const cornerRadius = useSettingsStore((state) => state.cornerRadius);
  const setCornerRadius = useSettingsStore((state) => state.setCornerRadius);
  const reducedMotion = useSettingsStore((state) => state.reducedMotion);
  const setReducedMotion = useSettingsStore((state) => state.setReducedMotion);

  const [draft, setDraft] = useState<Theme | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Theme | null>(null);

  const openCreate = () => setDraft(newThemeDraft(activeTheme, themes));

  const openDuplicate = useCallback(
    (theme: Theme) => setDraft(duplicateTheme(theme, themes)),
    [themes],
  );

  const openEdit = useCallback(
    (theme: Theme) =>
      setDraft({
        ...theme,
        light: { ...theme.light },
        dark: { ...theme.dark },
      }),
    [],
  );

  const handleDelete = useCallback((theme: Theme) => {
    setDeleteTarget(theme);
  }, []);

  const handleSave = (theme: Theme) => {
    saveTheme(theme);
    setDraft(null);
    toast.success(`Saved “${theme.name}”`);
  };

  const handleImport = (theme: Theme) => {
    importTheme(theme);
    toast.success(`Added “${theme.name}”`);
  };

  const handleExport = useCallback(async (theme: Theme) => {
    try {
      const result = await exportThemeFile(theme);
      if (result === "saved") {
        toast.success("Theme exported");
      } else if (result === "clipboard") {
        toast.success("Theme JSON copied to your clipboard");
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not export that theme.",
      );
    }
  }, []);

  const confirmDelete = () => {
    if (!deleteTarget) return;
    deleteTheme(deleteTarget.id);
    toast.success(`Deleted “${deleteTarget.name}”`);
    setDeleteTarget(null);
  };

  if (draft) {
    return (
      <ThemeEditor
        initial={draft}
        defaultMode={resolveIsDark(mode) ? "dark" : "light"}
        onSave={handleSave}
        onCancel={() => setDraft(null)}
      />
    );
  }

  return (
    <SettingsPage
      title="Appearance"
      description="Customize the look and feel of the app."
    >
      <SettingsSection title="Display">
        <SettingsCard>
          <SettingRow
            title="Font size"
            description="Adjust the text size across the app."
          >
            <Segmented
              label="Font size"
              value={fontSize}
              options={FONT_SIZE_OPTIONS}
              onChange={setFontSize}
            />
          </SettingRow>

          <SettingRow
            title="Corner radius"
            description="How round corners are across the app."
          >
            <Segmented
              label="Corner radius"
              value={cornerRadius}
              options={RADIUS_OPTIONS}
              onChange={setCornerRadius}
            />
          </SettingRow>

          <SettingRow
            title="Reduced motion"
            description="Minimize animations throughout the app."
          >
            <Switch
              checked={reducedMotion}
              onCheckedChange={setReducedMotion}
              aria-label="Reduced motion"
            />
          </SettingRow>
        </SettingsCard>
      </SettingsSection>

      <SettingsSection
        title="Color scheme"
        description="Use light, dark, or follow your system."
      >
        <ModePicker mode={mode} theme={activeTheme} onChange={setMode} />
      </SettingsSection>

      <SettingsSection
        title="Themes"
        description="A palette for the whole app. Duplicate one to make it yours."
        action={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={openCreate}>
              <Sparkles />
              Create theme
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setImportOpen(true)}
            >
              <Plus />
              Add theme
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {themes.map((theme) => (
            <ThemeCard
              key={theme.id}
              theme={theme}
              selected={theme.id === themeId}
              onSelect={setThemeId}
              onDuplicate={openDuplicate}
              onEdit={theme.builtin ? undefined : openEdit}
              onExport={handleExport}
              onDelete={theme.builtin ? undefined : handleDelete}
            />
          ))}
        </div>
      </SettingsSection>

      <ThemeImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        onImport={handleImport}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete theme?"
        description={`“${deleteTarget?.name ?? ""}” will be removed from this device. This cannot be undone.`}
        confirmLabel="Delete"
        onConfirm={confirmDelete}
      />
    </SettingsPage>
  );
};
