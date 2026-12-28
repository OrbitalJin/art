import { ModelPickerDialog } from "@/components/models/model-picker-dialog";
import { ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useModelCatalog } from "@/lib/store/use-model-catalog-store";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { modelDisplayOf } from "@/lib/ai/model-display";
import { MODELS, type ModelId } from "@/lib/ai/models";
import { cn } from "@/lib/utils";
import { ReadoutButton } from "./readout-button";

interface Props {
  sessionId: string;
  modelId: ModelId;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  disabled?: boolean;
}

/**
 * The composer's session-model readout. Shows which model the current session
 * will use and opens the picker directly: the full gateway picker when enabled,
 * otherwise a quiet menu of Art's presets.
 */
export const ModelControl: React.FC<Props> = ({
  sessionId,
  modelId,
  open,
  onOpenChange,
  disabled,
}) => {
  const catalogModels = useModelCatalog();
  const setModel = useSessionIndex((state) => state.setModel);
  const globalModelPicker = useSettingsStore(
    (state) => state.globalModelPicker,
  );
  const model = modelDisplayOf(modelId, catalogModels);
  const label = `Model: ${model.name}. Change model`;

  const content = (
    <>
      <span className="max-w-[30vw] truncate sm:max-w-[14rem]">
        {model.name}
      </span>
      <ChevronDown
        strokeWidth={2}
        className="size-3 shrink-0 text-content-secondary"
        aria-hidden
      />
    </>
  );

  if (globalModelPicker) {
    return (
      <>
        <ReadoutButton
          label={label}
          aria-haspopup="dialog"
          onClick={() => onOpenChange(true)}
          disabled={disabled}
        >
          {content}
        </ReadoutButton>
        <ModelPickerDialog
          open={open}
          onOpenChange={onOpenChange}
          value={modelId}
          onSelect={(id) => setModel(sessionId, id)}
        />
      </>
    );
  }

  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger
        disabled={disabled}
        render={<ReadoutButton label={label} />}
      >
        {content}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        side="top"
        className="w-72 rounded-xl p-1.5"
      >
        <DropdownMenuGroup className="flex flex-col gap-1">
          <DropdownMenuLabel className="px-2.5 pb-1 pt-1.5">
            Model
          </DropdownMenuLabel>
          {!model.isPreset && (
            <DropdownMenuItem
              disabled
              className="flex items-start gap-2 rounded-lg px-2.5 py-2"
            >
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-xs font-medium leading-tight text-foreground">
                  {model.name}
                </span>
                <span className="text-[10px] leading-snug text-content-secondary">
                  {model.providerName} · current selection
                </span>
              </span>
            </DropdownMenuItem>
          )}
          {MODELS.map((entry) => {
            const selected = entry.id === modelId;
            return (
              <DropdownMenuItem
                key={entry.id}
                disabled={disabled}
                onClick={() => setModel(sessionId, entry.id)}
                className={cn(
                  "flex items-start gap-2 rounded-lg px-2.5 py-2",
                  selected && "bg-accent",
                )}
              >
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex items-center gap-1.5 text-xs font-medium leading-tight text-foreground">
                    {entry.displayName}
                    <span className="font-mono text-3xs font-normal text-content-secondary">
                      1M
                    </span>
                  </span>
                  <span className="line-clamp-2 text-[10px] leading-snug text-content-secondary">
                    {entry.description}
                  </span>
                </span>
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
