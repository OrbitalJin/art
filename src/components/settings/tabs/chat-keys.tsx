import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { cn } from "@/lib/utils";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import React, { useState } from "react";
import { toast } from "sonner";
import { INPUT_CLASSES, SettingRow } from "./settings-layout";

type KeysStatus = ReturnType<typeof useSettingsStore.getState>["keysStatus"];

const maskKey = (key: string) => {
  const tail = key.length > 8 ? key.slice(-4) : "";
  return `••••••••${tail}`;
};

interface KeyEditorProps {
  label: string;
  placeholder: string;
  value: string;
  onSave: (value: string) => void;
  onRemove: () => void;
  onCancel: () => void;
}

const KeyEditor: React.FC<KeyEditorProps> = ({
  label,
  placeholder,
  value,
  onSave,
  onRemove,
  onCancel,
}) => {
  const [showKey, setShowKey] = useState(false);
  const [draft, setDraft] = useState(value);
  const [prevValue, setPrevValue] = useState(value);

  // Reset the editor when the stored key changes, without an effect.
  if (value !== prevValue) {
    setPrevValue(value);
    setDraft(value);
    setShowKey(false);
  }

  const trimmed = draft.trim();
  const canSave = trimmed.length > 0 && trimmed !== value;
  const canRemove = value.length > 0;

  const handleSave = () => {
    if (!canSave) return;
    onSave(trimmed);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter") handleSave();
    if (event.key === "Escape") onCancel();
  };

  const wrapperClasses = cn(
    "flex flex-col gap-2 px-4 pb-4",
    "animate-in fade-in-0 slide-in-from-top-1 duration-150",
  );

  const inputClasses = cn(INPUT_CLASSES, "pr-9 font-mono");

  const toggleClasses = cn(
    "absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 cursor-pointer",
    "items-center justify-center rounded-sm text-muted-foreground/70",
    "outline-none transition-colors duration-150",
    "hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
  );

  const removeClasses = cn(
    "cursor-pointer rounded-sm text-xs text-muted-foreground",
    "outline-none transition-colors duration-150",
    "hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring/50",
  );

  const ToggleIcon = showKey ? EyeOff : Eye;
  const toggleLabel = showKey ? "Hide key" : "Show key";

  return (
    <div className={wrapperClasses}>
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Input
            type={showKey ? "text" : "password"}
            placeholder={placeholder}
            aria-label={label}
            autoComplete="off"
            spellCheck={false}
            data-1p-ignore
            data-lpignore="true"
            autoFocus
            className={inputClasses}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleKeyDown}
          />
          <button
            type="button"
            onClick={() => setShowKey((show) => !show)}
            aria-label={toggleLabel}
            aria-pressed={showKey}
            className={toggleClasses}
          >
            <ToggleIcon className="size-3.5" aria-hidden />
          </button>
        </div>

        <Button
          type="button"
          size="sm"
          disabled={!canSave}
          onClick={handleSave}
          className="h-8 w-16 text-xs shadow-none"
        >
          Save
        </Button>
      </div>

      {canRemove && (
        <div className="flex justify-end">
          <button type="button" onClick={onRemove} className={removeClasses}>
            Remove key
          </button>
        </div>
      )}
    </div>
  );
};

interface SecretKeyFieldProps {
  label: string;
  placeholder: string;
  value: string;
  status: KeysStatus;
  error: string | null;
  onSave: (value: string) => void;
  /** Shown when the field is configured and not in an error state. */
  description?: string;
}

export const SecretKeyField: React.FC<SecretKeyFieldProps> = ({
  label,
  placeholder,
  value,
  status,
  error,
  onSave,
  description: hint,
}) => {
  const [editing, setEditing] = useState(false);

  const configured = value.length > 0;
  const loading = configured && status === "loading";
  const failed = configured && status === "error";
  const preview = maskKey(value);
  const buttonText = editing ? "Cancel" : configured ? "Edit" : "Add";
  const buttonVariant = editing || configured ? "outline" : "default";
  const errorText = error ?? "Could not resolve the art key.";
  const description = failed ? errorText : (hint ?? "Stored on this device.");

  const previewClasses = cn(
    "font-mono text-xs",
    failed ? "text-destructive" : "text-muted-foreground",
  );

  const handleSave = (next: string) => {
    onSave(next);
    setEditing(false);
    toast.success("Key saved");
  };

  const handleRemove = () => {
    onSave("");
    setEditing(false);
    toast.success("Key removed");
  };

  const handleCancel = () => setEditing(false);

  return (
    <div className="flex flex-col">
      <SettingRow title={label} description={description}>
        <div className="flex items-center gap-3">
          {loading && (
            <Loader2
              className="size-3 animate-spin text-muted-foreground"
              aria-label="Resolving key"
            />
          )}
          {configured && <span className={previewClasses}>{preview}</span>}
          <Button
            type="button"
            size="sm"
            variant={buttonVariant}
            className="h-8 text-xs shadow-none"
            onClick={() => setEditing((open) => !open)}
          >
            {buttonText}
          </Button>
        </div>
      </SettingRow>

      {editing && (
        <KeyEditor
          label={label}
          placeholder={placeholder}
          value={value}
          onSave={handleSave}
          onRemove={handleRemove}
          onCancel={handleCancel}
        />
      )}
    </div>
  );
};
