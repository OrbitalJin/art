import { CalendarDays, Columns3, List, type LucideIcon } from "lucide-react";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { PanelRow } from "@/components/ui/panel-row";
import { SidebarSwitcher } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import type { View } from "@/lib/store/tasks/types";
import { useTasksView } from "@/hooks/use-tasks-view";

const MODES: Array<{ id: View; label: string; icon: LucideIcon }> = [
  { id: "stream", label: "Stream", icon: List },
  { id: "board", label: "Board", icon: Columns3 },
  { id: "calendar", label: "Calendar", icon: CalendarDays },
];

const menuItemClassName =
  "data-[highlighted]:bg-accent data-[highlighted]:text-foreground";

/** The task view, in the header: Stream / Board / Calendar. */
export const TaskViewMenu: React.FC = () => {
  const { view: currentView, setView } = useTasksView();

  const current = MODES.find((mode) => mode.id === currentView) ?? MODES[0];
  const CurrentIcon = current.icon;

  return (
    <SidebarSwitcher
      icon={
        <CurrentIcon strokeWidth={1.75} className="size-3" />
      }
      label={current.label}
      description="Task view"
    >
      {MODES.map(({ id, label, icon: Icon }) => {
        const active = currentView === id;

        return (
          <DropdownMenuItem
            key={id}
            onClick={() => setView(id)}
            render={
              <PanelRow
                icon={
                  <Icon
                    strokeWidth={1.75}
                    className={cn(
                      "size-3 shrink-0 text-content-secondary",
                      active && "text-primary",
                    )}
                  />
                }
                label={label}
                active={active}
                aria-current={active ? "true" : undefined}
                className={menuItemClassName}
              />
            }
          />
        );
      })}
    </SidebarSwitcher>
  );
};
