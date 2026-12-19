import { createContext, useContext } from "react";

export type SettingsSectionId =
  | "keys"
  | "memory"
  | "access"
  | "identities"
  | "appearance"
  | "data";

interface SettingsChromeValue {
  /** Jump to another section inside the settings sheet. */
  openSection: (id: SettingsSectionId) => void;
  /** Append crumbs under the active section, e.g. Themes / theme name. */
  setTrail: (trail: string[]) => void;
}

export const SettingsChromeContext =
  createContext<SettingsChromeValue | null>(null);

export const useSettingsChrome = () => {
  const value = useContext(SettingsChromeContext);

  if (!value) {
    throw new Error("useSettingsChrome must be used inside SettingsDialog");
  }

  return value;
};
