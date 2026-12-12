import { StaticSidebar as SharedStaticSidebar } from "@/components/ui/static-sidebar";
import { SidebarContent } from "@/components/journal/sidebar/content";
import type React from "react";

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
      <SidebarContent
        onClose={() => setIsOpen(false)}
        query={query}
        setQuery={setQuery}
      />
    </SharedStaticSidebar>
  );
};
