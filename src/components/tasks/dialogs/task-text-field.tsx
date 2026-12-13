import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { TaskField } from "./task-field";

interface TaskTextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  "aria-invalid"?: boolean;
  /** Renders a textarea instead of a single-line input. */
  multiline?: boolean;
  autoFocus?: boolean;
}

/** Labelled text input or textarea used by the task form. */
export const TaskTextField: React.FC<TaskTextFieldProps> = ({
  label,
  value,
  onChange,
  placeholder,
  "aria-invalid": ariaInvalid,
  multiline,
  autoFocus,
}) => (
  <TaskField label={label}>
    {multiline ? (
      <Textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-invalid={ariaInvalid}
        className="min-h-24 w-full min-w-0 resize-none break-words text-sm leading-relaxed"
      />
    ) : (
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-invalid={ariaInvalid}
        className="h-10"
        autoFocus={autoFocus}
      />
    )}
  </TaskField>
);
