import React from "react";
import { StaticSidebar as SharedStaticSidebar } from "@/components/ui/static-sidebar";
import { SidebarContent } from "./content";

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
