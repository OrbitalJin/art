import { useActiveTheme } from "@/contexts/theme-context";
import { useThemeStore } from "@/lib/store/use-theme-store";
import { SettingsSection } from "../tabs/settings-layout";
import { ModePicker } from "./theme-visuals";

/** Isolated so a palette change only repaints the three scheme cards. */
export const ColorSchemeSection = () => {
  const mode = useThemeStore((state) => state.mode);
  const setMode = useThemeStore((state) => state.setMode);
  const activeTheme = useActiveTheme();

  return (
    <SettingsSection
      title="Color scheme"
      description="Use light, dark, or follow your system."
    >
      <ModePicker mode={mode} theme={activeTheme} onChange={setMode} />
    </SettingsSection>
  );
};
