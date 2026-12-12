import type { ReactNode } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { TaskField } from "./task-field";

type Urgency = "low" | "medium" | "high";

const isUrgency = (value: string): value is Urgency =>
  value === "low" || value === "medium" || value === "high";

interface UrgencyOptionProps {
  dotClassName: string;
  label: string;
}

const UrgencyOption = ({ dotClassName, label }: UrgencyOptionProps) => (
  <span className="flex items-center gap-2">
    <span className={cn("size-2 rounded-full", dotClassName)} />
    {label}
  </span>
);

interface TaskUrgencySelectorProps {
  value: Urgency;
  onChange: (value: Urgency) => void;
}

const URGENCY_OPTIONS = [
  {
    value: "low",
    label: <UrgencyOption dotClassName="bg-green-500" label="Low" />,
  },
  {
    value: "medium",
    label: <UrgencyOption dotClassName="bg-amber-500" label="Medium" />,
  },
  {
    value: "high",
    label: <UrgencyOption dotClassName="bg-red-500" label="High" />,
  },
] satisfies { value: Urgency; label: ReactNode }[];

export const TaskUrgencySelector: React.FC<TaskUrgencySelectorProps> = ({
  value,
  onChange,
}) => {
  const handleValueChange = (next: string | null) => {
    if (next && isUrgency(next)) onChange(next);
  };

  return (
    <TaskField label="Urgency">
      <Select
        value={value}
        items={URGENCY_OPTIONS}
        onValueChange={handleValueChange}
      >
        <SelectTrigger className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {URGENCY_OPTIONS.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </TaskField>
  );
};
