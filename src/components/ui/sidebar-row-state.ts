import { useState } from "react";
import { cn } from "@/lib/utils";
import { overlaySurfaceClassName } from "@/components/ui/overlay";

export const menuContentClassName = cn(
  "w-44 rounded-xl p-1",
  overlaySurfaceClassName,
  "shadow-lg shadow-black/10",
);

export const sidebarMenuItemClassName = "rounded-lg";

export const sidebarMenuDeleteClassName = cn(
  sidebarMenuItemClassName,
  "text-destructive focus:bg-destructive/10 focus:text-destructive",
);

/** Open state for a row's dropdown plus its delete confirmation. */
export const useSidebarMenu = (onOpenChange?: (open: boolean) => void) => {
  const [open, setOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  };

  // Opens the confirm dialog after the menu has closed, so the two popups
  // never fight over focus.
  const selectDelete = () => {
    handleOpenChange(false);
    requestAnimationFrame(() => setConfirmOpen(true));
  };

  return { open, confirmOpen, setConfirmOpen, handleOpenChange, selectDelete };
};
