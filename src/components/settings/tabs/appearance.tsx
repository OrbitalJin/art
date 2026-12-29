import { useCallback, useMemo, useState } from "react";
import { Plus, Brush } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Switch } from "@/components/ui/switch";
import { ColorSchemeSection } from "@/components/settings/appearance/color-scheme-section";
import { ThemeEditor } from "@/components/settings/appearance/theme-editor";
import { ThemeExportDialog } from "@/components/settings/appearance/theme-export-dialog";
import { ThemeGrid } from "@/components/settings/appearance/theme-grid";
import { ThemeImportDialog } from "@/components/settings/appearance/theme-import-dialog";
import {
  useAppearanceStore,
  type FloatingPlayerPlacement,
} from "@/lib/store/use-appearance-store";
import { useThemeStore } from "@/lib/store/use-theme-store";
import { DEFAULT_THEME_ID } from "@/lib/theme/builtin";
import {
  allThemes,
  duplicateTheme,
  newThemeDraft,
  resolveTheme,
} from "@/lib/theme/catalog";
import type { Theme } from "@/lib/theme/types";
import { cn } from "@/lib/utils";
import {
  SettingRow,
  SettingsCard,
  SettingsPage,
  SettingsSection,
} from "./settings-layout";

const Segmented = <T extends string | number>({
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
            : "text-content-secondary hover:text-foreground",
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

const INTERFACE_SCALE_OPTIONS = [
  { value: 1, label: "100%" },
  { value: 1.1, label: "110%" },
  { value: 1.2, label: "120%" },
  { value: 1.3, label: "130%" },
];

const RADIUS_OPTIONS = [
  { value: "none" as const, label: "None" },
  { value: "small" as const, label: "Small" },
  { value: "medium" as const, label: "Medium" },
  { value: "large" as const, label: "Large" },
];

const FLOATING_PLAYER_OPTIONS: ReadonlyArray<{
  value: FloatingPlayerPlacement;
  label: string;
}> = [
  { value: "off", label: "Off" },
  { value: "icon", label: "Icon" },
  { value: "pill", label: "Pill" },
  { value: "corner", label: "Corner" },
];

export const AppearanceSettingTab = () => {
  const userThemes = useThemeStore((state) => state.userThemes);
  const saveTheme = useThemeStore((state) => state.saveTheme);
  const importTheme = useThemeStore((state) => state.importTheme);
  const deleteTheme = useThemeStore((state) => state.deleteTheme);

  const themes = useMemo(() => allThemes(userThemes), [userThemes]);

  const fontSize = useAppearanceStore((state) => state.fontSize);
  const setFontSize = useAppearanceStore((state) => state.setFontSize);
  const cornerRadius = useAppearanceStore((state) => state.cornerRadius);
  const setCornerRadius = useAppearanceStore((state) => state.setCornerRadius);
  const reducedMotion = useAppearanceStore((state) => state.reducedMotion);
  const setReducedMotion = useAppearanceStore(
    (state) => state.setReducedMotion,
  );
  const interfaceScale = useAppearanceStore((state) => state.interfaceScale);
  const setInterfaceScale = useAppearanceStore(
    (state) => state.setInterfaceScale,
  );
  const floatingPlayerPlacement = useAppearanceStore(
    (state) => state.floatingPlayerPlacement,
  );
  const setFloatingPlayerPlacement = useAppearanceStore(
    (state) => state.setFloatingPlayerPlacement,
  );
  const resetAppearanceStore = useAppearanceStore((state) => state.reset);

  const resetAppearance = () => {
    resetAppearanceStore();
    useThemeStore.setState({ mode: "system", activeId: DEFAULT_THEME_ID });
    toast.success("Appearance defaults restored");
  };

  const [draft, setDraft] = useState<Theme | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [exportTarget, setExportTarget] = useState<Theme | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Theme | null>(null);

  const openCreate = () => {
    const { activeId, userThemes: stored } = useThemeStore.getState();
    const all = allThemes(stored);
    setDraft(newThemeDraft(resolveTheme(activeId, stored), all));
  };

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

  const handleExport = useCallback((theme: Theme) => {
    setExportTarget(theme);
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
        onSave={handleSave}
        onCancel={() => setDraft(null)}
      />
    );
  }

  return (
    <SettingsPage
      title="Appearance"
      description="Customize the look and feel of the app."
      restore={{
        label: "Restore Appearance defaults",
        title: "Restore Appearance defaults?",
        description:
          "Resets the color mode, active theme and display settings. Custom themes stay saved.",
        onConfirm: resetAppearance,
      }}
    >
      <SettingsSection title="Display">
        <SettingsCard>
          <SettingRow
            title="Interface scale"
            description="Scale the whole app, including panel sizes and controls."
          >
            <Segmented
              label="Interface scale"
              value={interfaceScale}
              options={INTERFACE_SCALE_OPTIONS}
              onChange={setInterfaceScale}
            />
          </SettingRow>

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

          <SettingRow
            title="Floating music player"
            description="Show it as a top-bar icon, a now-playing pill, a floating corner button, or hide it."
          >
            <Segmented
              label="Floating music player"
              value={floatingPlayerPlacement}
              options={FLOATING_PLAYER_OPTIONS}
              onChange={setFloatingPlayerPlacement}
            />
          </SettingRow>
        </SettingsCard>
      </SettingsSection>

      <ColorSchemeSection />

      <SettingsSection
        title="Themes"
        description="A palette for the whole app. Duplicate one to make it yours."
        action={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={openCreate}>
              <Brush />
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
        <ThemeGrid
          themes={themes}
          onDuplicate={openDuplicate}
          onEdit={openEdit}
          onExport={handleExport}
          onDelete={handleDelete}
        />
      </SettingsSection>

      <ThemeImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        onImport={handleImport}
      />

      <ThemeExportDialog
        theme={exportTarget}
        onOpenChange={(open) => {
          if (!open) setExportTarget(null);
        }}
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
