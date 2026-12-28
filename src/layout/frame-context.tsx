import { createContext, useContext } from "react";

export interface FrameLayoutValue {
  /** Below lg the sidebar and inspector are exclusive overlays. */
  compact: boolean;
  sidebarOpen: boolean;
  inspectorOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  setInspectorOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  toggleInspector: () => void;
}

export const FrameLayoutContext = createContext<FrameLayoutValue | null>(null);

export const useFrameLayout = () => {
  const value = useContext(FrameLayoutContext);

  if (!value) {
    throw new Error("useFrameLayout must be used inside PageFrame");
  }

  return value;
};
