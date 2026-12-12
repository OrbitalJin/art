import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Project } from "@/lib/store/tasks/types";
import { TaskField } from "./task-field";

interface TaskProjectSelectorProps {
  value: string;
  onChange: (value: string) => void;
  projects: Project[];
  inboxName: string;
}

export const TaskProjectSelector: React.FC<TaskProjectSelectorProps> = ({
  value,
  onChange,
  projects,
  inboxName,
}) => {
  const options = [
    { value: "inbox", label: inboxName },
    ...projects.map((project) => ({ value: project.id, label: project.name })),
  ];

  return (
    <TaskField label="Project">
      <Select
        value={value}
        items={options}
        onValueChange={(next) => {
          if (next) onChange(next)
        }}
      >
        <SelectTrigger className="w-full">
          <SelectValue placeholder="Select project" />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </TaskField>
  );
};
