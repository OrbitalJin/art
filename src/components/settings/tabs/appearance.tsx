// appearance-setting-tab.tsx
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useTheme } from "@/contexts/theme-context";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { cn } from "@/lib/utils";
import {
  SELECT_TRIGGER_CLASSES,
  SettingRow,
  SettingsCard,
  SettingsPage,
  SettingsSection,
} from "./settings-layout";

const Segmented: React.FC<{
  label: string;
  children: React.ReactNode;
}> = ({ label, children }) => (
  <div
    role="radiogroup"
    aria-label={label}
    className="flex items-center rounded-lg bg-muted/50 p-0.5 ring-1 ring-border/60"
  >
    {children}
  </div>
);

const SegmentedItem: React.FC<{
  label: string;
  selected: boolean;
  onSelect: () => void;
}> = ({ label, selected, onSelect }) => {
  const itemClasses = cn(
    "h-7 cursor-pointer rounded-md px-3 text-xs whitespace-nowrap outline-none",
    "transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring/50",
    selected
      ? "bg-background text-foreground shadow-sm ring-1 ring-border/60"
      : "text-muted-foreground hover:text-foreground",
  );

  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={itemClasses}
    >
      {label}
    </button>
  );
};

const THEME_OPTIONS = [
  { value: "midnight bloom", label: "Midnight Bloom" },
  { value: "pastel dreams", label: "Pastel Dreams" },
  { value: "amethyst haze", label: "Amethyst Haze" },
  { value: "violet bloom", label: "Violet Bloom" },
  { value: "cosmic night", label: "Cosmic Night" },
  { value: "sunny sprout", label: "Sunny Sprout" },
  { value: "quantum rose", label: "Quantum Rose" },
  { value: "flutter shy", label: "Flutter Shy" },
  { value: "claude plus", label: "Claude Plus" },
  { value: "dark matter", label: "Dark Matter" },
  { value: "mocha mousse", label: "Mocha Mousse" },
  { value: "terminal", label: "Terminal" },
  { value: "notebook", label: "Notebook" },
  { value: "vercel", label: "Vercel" },
  { value: "claude", label: "Claude" },
  { value: "pony", label: "Pony" },
  { value: "aero", label: "Aero" },
  { value: "zen", label: "Zen" },
  { value: "t3 chat", label: "T3" },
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
            <Segmented label="Theme">
              <SegmentedItem
                label="Light"
                selected={mode === "light"}
                onSelect={() => setMode("light")}
              />
              <SegmentedItem
                label="Dark"
                selected={mode === "dark"}
                onSelect={() => setMode("dark")}
              />
              <SegmentedItem
                label="System"
                selected={mode === "system"}
                onSelect={() => setMode("system")}
              />
            </Segmented>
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
            <Segmented label="Font size">
              <SegmentedItem
                label="Small"
                selected={fontSize === "small"}
                onSelect={() => setFontSize("small")}
              />
              <SegmentedItem
                label="Medium"
                selected={fontSize === "medium"}
                onSelect={() => setFontSize("medium")}
              />
              <SegmentedItem
                label="Large"
                selected={fontSize === "large"}
                onSelect={() => setFontSize("large")}
              />
            </Segmented>
          </SettingRow>

          <SettingRow
            title="Corner radius"
            description="How round corners are across the app."
          >
            <Segmented label="Corner radius">
              <SegmentedItem
                label="None"
                selected={cornerRadius === "none"}
                onSelect={() => setCornerRadius("none")}
              />
              <SegmentedItem
                label="Small"
                selected={cornerRadius === "small"}
                onSelect={() => setCornerRadius("small")}
              />
              <SegmentedItem
                label="Medium"
                selected={cornerRadius === "medium"}
                onSelect={() => setCornerRadius("medium")}
              />
              <SegmentedItem
                label="Large"
                selected={cornerRadius === "large"}
                onSelect={() => setCornerRadius("large")}
              />
            </Segmented>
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
