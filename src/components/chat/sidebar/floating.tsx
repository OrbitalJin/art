import React from "react";
import { FloatingSidebar as SharedFloatingSidebar } from "@/components/ui/floating-sidebar";
import { SidebarContent } from "./content";

interface Props {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  query: string;
  setQuery: (query: string) => void;
}

export const FloatingSidebar: React.FC<Props> = ({
  isOpen,
  setIsOpen,
  query,
  setQuery,
}) => {
  return (
    <SharedFloatingSidebar isOpen={isOpen} onOpenChange={setIsOpen}>
      <SidebarContent
        onClose={() => setIsOpen(false)}
        onSessionSwitch={() => {}}
        query={query}
        setQuery={setQuery}
      />
    </SharedFloatingSidebar>
  );
};
