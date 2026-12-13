import { memo } from "react";
import { useThemeStore } from "@/lib/store/use-theme-store";
import type { Theme } from "@/lib/theme/types";
import { ThemeCard } from "./theme-card";

interface Props {
  themes: Theme[];
  onDuplicate: (theme: Theme) => void;
  onEdit: (theme: Theme) => void;
  onExport: (theme: Theme) => void;
  onDelete: (theme: Theme) => void;
}

/**
 * Subscribes to the active id itself, so choosing a theme re-renders the grid
 * (and the two selection rings) without re-rendering the whole settings page.
 */
const ThemeGridImpl = ({ themes, onDuplicate, onEdit, onExport, onDelete }: Props) => {
  const themeId = useThemeStore((state) => state.activeId);
  const setThemeId = useThemeStore((state) => state.setActiveTheme);

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
      {themes.map((theme) => (
        <ThemeCard
          key={theme.id}
          theme={theme}
          selected={theme.id === themeId}
          onSelect={setThemeId}
          onDuplicate={onDuplicate}
          onEdit={theme.builtin ? undefined : onEdit}
          onExport={onExport}
          onDelete={theme.builtin ? undefined : onDelete}
        />
      ))}
    </div>
  );
};

export const ThemeGrid = memo(ThemeGridImpl);
