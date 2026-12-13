import React from "react";
import { StaticSidebar as SharedStaticSidebar } from "@/components/ui/static-sidebar";
import { TasksSidebarContent } from "./content";
import { useFloatingControlsGhost } from "@/hooks/use-floating-controls-ghost";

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
}) => {
  const ghost = useFloatingControlsGhost();

  return (
    <SharedStaticSidebar isOpen={isOpen} onOpenChange={setIsOpen} ghost={ghost}>
      <TasksSidebarContent
        onClose={() => setIsOpen(false)}
        query={query}
        setQuery={setQuery}
        onCreateTask={onCreateTask}
      />
    </SharedStaticSidebar>
  );
};
