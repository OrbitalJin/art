// appearance-setting-tab.tsx
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { THEME_COLORS, useTheme } from "@/contexts/theme-context";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { cn } from "@/lib/utils";
import {
  SELECT_TRIGGER_CLASSES,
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

const THEME_OPTIONS = THEME_COLORS.map((value) => ({
  value,
  label:
    value === "t3 chat"
      ? "T3"
      : value.replace(/\b\w/g, (letter) => letter.toUpperCase()),
}));

const MODE_OPTIONS = [
  { value: "light" as const, label: "Light" },
  { value: "dark" as const, label: "Dark" },
  { value: "system" as const, label: "System" },
];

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
  const { mode, setMode, color, setColor } = useTheme();
  const fontSize = useSettingsStore((state) => state.fontSize);
  const setFontSize = useSettingsStore((state) => state.setFontSize);
  const cornerRadius = useSettingsStore((state) => state.cornerRadius);
  const setCornerRadius = useSettingsStore((state) => state.setCornerRadius);
  const reducedMotion = useSettingsStore((state) => state.reducedMotion);
  const setReducedMotion = useSettingsStore((state) => state.setReducedMotion);

  return (
    <SettingsPage
      title="Appearance"
      description="Customize the look and feel of the app."
    >
      <SettingsSection title="Theme">
        <SettingsCard>
          <SettingRow title="Mode" description="Choose a light or dark mode.">
            <Segmented label="Theme" value={mode} options={MODE_OPTIONS} onChange={setMode} />
          </SettingRow>

          <SettingRow
            title="Accent color"
            description="The color palette used across the app."
          >
            <Select
              value={color}
              items={THEME_OPTIONS}
              onValueChange={(value) => {
                if (value) setColor(value)
              }}
            >
              <SelectTrigger
                className={SELECT_TRIGGER_CLASSES}
                aria-label="Accent color"
              >
                <SelectValue placeholder="Select a theme" />
              </SelectTrigger>
              <SelectContent>
                {THEME_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingRow>
        </SettingsCard>
      </SettingsSection>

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
    </SettingsPage>
  );
};
