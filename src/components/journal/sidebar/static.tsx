import { StaticSidebar as SharedStaticSidebar } from "@/components/ui/static-sidebar";
import { SidebarContent } from "@/components/journal/sidebar/content";
import type React from "react";

interface Props {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
}

export const StaticSidebar: React.FC<Props> = ({ isOpen, setIsOpen }) => {
  return (
    <SharedStaticSidebar isOpen={isOpen} onOpenChange={setIsOpen}>
      <SidebarContent onClose={() => setIsOpen(false)} />
    </SharedStaticSidebar>
  );
};
