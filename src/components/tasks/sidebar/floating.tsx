import React from "react";
import { FloatingSidebar as SharedFloatingSidebar } from "@/components/ui/floating-sidebar";
import { TasksSidebarContent } from "./content";

interface Props {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  query: string;
  setQuery: (query: string) => void;
  onCreateTask: () => void;
}

export const TasksFloatingSidebar: React.FC<Props> = ({
  isOpen,
  setIsOpen,
  query,
  setQuery,
  onCreateTask,
}) => (
  <SharedFloatingSidebar isOpen={isOpen} onOpenChange={setIsOpen}>
    <TasksSidebarContent
      onClose={() => setIsOpen(false)}
      query={query}
      setQuery={setQuery}
      onCreateTask={onCreateTask}
    />
  </SharedFloatingSidebar>
);
