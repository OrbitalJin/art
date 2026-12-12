import { useHotkey } from "@tanstack/react-hotkeys";
import { shortcutKeys } from "@/lib/shortcuts";

export const useSidebarToggle = (onToggle: () => void) => {
  useHotkey(shortcutKeys("sidebar"), () => onToggle(), { ignoreInputs: false });
};
