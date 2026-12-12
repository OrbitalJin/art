import React from "react";
import { StaticSidebar as SharedStaticSidebar } from "@/components/ui/static-sidebar";
import { SidebarContent } from "./content";

interface Props {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  query: string;
  setQuery: (query: string) => void;
}

export const StaticSidebar: React.FC<Props> = ({
  isOpen,
  setIsOpen,
  query,
  setQuery,
}) => {
  return (
    <SharedStaticSidebar isOpen={isOpen} onOpenChange={setIsOpen}>
      <SidebarContent onClose={() => setIsOpen(false)} query={query} setQuery={setQuery} />
    </SharedStaticSidebar>
  );
};
