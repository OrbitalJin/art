import { createContext, useContext } from "react";

export interface FrameLayoutValue {
  /** Below lg the sidebar is an overlay. */
  compact: boolean;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
}

export const FrameLayoutContext = createContext<FrameLayoutValue | null>(null);

export const useFrameLayout = () => {
  const value = useContext(FrameLayoutContext);

  if (!value) {
    throw new Error("useFrameLayout must be used inside PageFrame");
  }

  return value;
};
