import React from "react";
import { StaticSidebar as SharedStaticSidebar } from "@/components/ui/static-sidebar";
import { TasksSidebarContent } from "./content";

interface Props {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  query: string;
  setQuery: (query: string) => void;
  onCreateTask: () => void;
}

export const TasksStaticSidebar: React.FC<Props> = ({
  isOpen,
  setIsOpen,
  query,
  setQuery,
  onCreateTask,
}) => (
  <SharedStaticSidebar isOpen={isOpen} onOpenChange={setIsOpen}>
    <TasksSidebarContent
      onClose={() => setIsOpen(false)}
      query={query}
      setQuery={setQuery}
      onCreateTask={onCreateTask}
    />
  </SharedStaticSidebar>
);
