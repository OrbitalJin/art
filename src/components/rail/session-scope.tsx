import {
  Book,
  Cpu,
  FolderClosed,
  FolderPlus,
  Lock,
  Plus,
  Wrench,
  X,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { formatContext } from "@/lib/ai/gateway-catalog";
import { modelDisplayOf } from "@/lib/ai/model-display";
import { MODELS } from "@/lib/ai/models";
import { PERSONAS } from "@/lib/ai/prompts/personas";
import { useModelCatalog } from "@/lib/store/use-model-catalog-store";
import { TOOL_GROUPS } from "@/lib/ai/tool-groups";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { recordScopeEvent } from "@/lib/store/session/commands";
import {
  accessModeLabel,
  type AccessMode,
  type SessionMeta,
  type ToolCallBlock,
} from "@/lib/store/session/types";
import { useChatStream } from "@/hooks/use-chat-stream";
import { useAgentTools } from "@/components/chat/composer/agent/use-agent-tools";
import { InspectorSection } from "./panel";
import { enabledToolCount } from "./tool-scope";

const NO_CALLS: ToolCallBlock[] = [];

const baseName = (path: string): string =>
  path.split(/[\\/]/).filter(Boolean).pop() ?? path;

interface ChoiceRowProps {
  title: string;
  meta?: string;
  description?: string;
  selected: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

/**
 * A flat choice row: label and description with a small primary check on the
 * right. Selected rows take the accent surface.
 */
const ChoiceRow: React.FC<ChoiceRowProps> = ({
  title,
  meta,
  description,
  selected,
  disabled,
  onSelect,
}) => (
  <button
    type="button"
    role="radio"
    aria-checked={selected}
    disabled={disabled}
    onClick={onSelect}
    className={cn(
      "group flex w-full items-center gap-2 rounded-md px-2 py-2 text-left",
      "outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50",
      "disabled:pointer-events-none disabled:opacity-50",
      selected && "bg-accent",
    )}
  >
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="flex items-baseline gap-1.5">
        <span className="text-[11px] font-medium leading-tight text-foreground">
          {title}
        </span>
        {meta ? (
          <span className="font-mono text-3xs text-muted-foreground">
            {meta}
          </span>
        ) : null}
      </span>
      {description ? (
        <span className="truncate text-[9.5px] leading-snug text-muted-foreground">
          {description}
        </span>
      ) : null}
    </span>
  </button>
);

export const ModelSection: React.FC<{ session: SessionMeta }> = ({
  session,
}) => {
  const setModel = useSessionIndex((state) => state.setModel);
  const { isSending } = useChatStream(session.id);
  const catalogModels = useModelCatalog();
  const model = modelDisplayOf(session.modelId, catalogModels);
  const contextLabel = model.context ? formatContext(model.context) : undefined;
  const summary = `${model.name}${contextLabel ? ` · ${contextLabel}` : ""}`;

  return (
    <InspectorSection icon={Cpu} label="Model" summary={summary}>
      <div
        role="radiogroup"
        aria-label="Model"
        className="flex flex-col gap-1"
      >
        {!model.isPreset && (
          <ChoiceRow
            title={model.name}
            meta={contextLabel}
            description={`${model.providerName} · current selection`}
            selected
            disabled={isSending}
            onSelect={() => undefined}
          />
        )}
        {MODELS.map((entry) => (
          <ChoiceRow
            key={entry.id}
            title={entry.displayName}
            meta="1M"
            description={entry.description}
            selected={entry.id === session.modelId}
            disabled={isSending}
            onSelect={() => setModel(session.id, entry.id)}
          />
        ))}
      </div>
    </InspectorSection>
  );
};

export const PersonaSection: React.FC<{ session: SessionMeta }> = ({
  session,
}) => {
  const setPersona = useSessionIndex((state) => state.setPersona);
  const { isSending } = useChatStream(session.id);
  const persona = PERSONAS[session.persona];

  return (
    <InspectorSection
      icon={Book}
      label="Persona"
      summary={persona?.label ?? "Default"}
    >
      <div
        role="radiogroup"
        aria-label="Persona"
        className="flex flex-col gap-1"
      >
        {Object.values(PERSONAS).map((entry) => (
          <ChoiceRow
            key={entry.id}
            title={entry.label}
            description={entry.description}
            selected={entry.id === session.persona}
            disabled={isSending}
            onSelect={() => setPersona(session.id, entry.id)}
          />
        ))}
      </div>
    </InspectorSection>
  );
};

export const ToolsSection: React.FC<{ session: SessionMeta }> = ({
  session,
}) => {
  const tools = useAgentTools(session, NO_CALLS);
  const count = enabledToolCount(session) - (session.groups?.memory ? 1 : 0);
  const hasFolders = (session.folders?.length ?? 0) > 0;

  return (
    <InspectorSection icon={Wrench} label="Tools" summary={`${count} on`}>
      <div className="flex flex-col gap-1">
        {TOOL_GROUPS.filter((group) => group.key !== "memory").map((group) => {
          const Icon = group.icon;
          const enabled =
            group.source === "files"
              ? Boolean(session.groups?.files && hasFolders)
              : session.groups?.[group.key] === true;
          const disabled = group.source === "files" && !hasFolders;
          const description = group.description;

          return (
            <div
              key={group.key}
              className="flex min-h-9 items-center gap-2 rounded-md px-2 py-1.5 transition-colors hover:bg-accent"
            >
              <Icon
                size={12}
                aria-hidden
                className="shrink-0 text-muted-foreground"
              />
              <span className="flex min-w-0 flex-1 flex-col gap-px">
                <span className="truncate text-[11px] text-foreground">
                  {group.label}
                </span>
                <span className="truncate text-3xs leading-snug text-muted-foreground">
                  {description}
                </span>
              </span>
              <Switch
                size="sm"
                checked={enabled}
                disabled={disabled}
                aria-label={group.label}
                onCheckedChange={(value) => tools.onToggle(group.key, value)}
              />
            </div>
          );
        })}
      </div>

      <div className="mt-1 border-t border-border pt-1">
        <button
          type="button"
          onClick={tools.onAddFolder}
          className="flex min-h-9 w-full items-center gap-2 rounded-md px-2 py-1.5 text-left outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <FolderPlus
            size={12}
            aria-hidden
            className="shrink-0 text-muted-foreground"
          />
          <span className="flex min-w-0 flex-1 flex-col gap-px">
            <span className="truncate text-[11px] text-foreground">
              {hasFolders ? "Add folder" : "Connect folder"}
            </span>
            <span className="truncate text-3xs leading-snug text-muted-foreground">
              {hasFolders
                ? "Give the assistant another folder"
                : "Let the assistant read & write local files"}
            </span>
          </span>
        </button>
      </div>

      {count > 0 && (
        <div className="mt-2 border-t border-border pt-1">
          <button
            type="button"
            onClick={tools.onRevokeAll}
            className="px-1.5 text-[10px] text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            Turn all off
          </button>
        </div>
      )}
    </InspectorSection>
  );
};

export const FoldersSection: React.FC<{ session: SessionMeta }> = ({
  session,
}) => {
  const tools = useAgentTools(session, NO_CALLS);
  const folders = session.folders ?? [];

  const summary =
    folders.length === 0
      ? "none"
      : folders.length === 1
        ? baseName(folders[0].path)
        : `${folders.length} folders`;

  return (
    <InspectorSection icon={FolderClosed} label="Folders" summary={summary}>
      {folders.length === 0 ? (
        <p className="text-[10px] leading-snug text-muted-foreground">
          Nothing shared yet. The assistant can only read folders you add.
        </p>
      ) : (
        <div className="flex flex-col gap-1">
          {folders.map((folder) => (
            <div
              key={folder.id}
              className="flex h-7 items-center gap-2 rounded-md px-2 text-[11px] text-foreground transition-colors hover:bg-accent"
            >
              <FolderClosed className="size-3 shrink-0 text-muted-foreground" />
              <span className="truncate">{folder.name}</span>
              <span className="ml-auto max-w-[52%] truncate font-mono text-3xs text-muted-foreground">
                {folder.path}
              </span>
              <button
                type="button"
                aria-label={`Remove ${folder.name}`}
                onClick={() => tools.onRemoveFolder(folder.id)}
                className="text-muted-foreground outline-none transition-colors hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <X className="size-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={tools.onAddFolder}
        className="mt-1 flex items-center gap-1.5 rounded-md px-2 py-1 text-[10px] text-foreground outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <Plus className="size-3" />
        Add folder
      </button>
    </InspectorSection>
  );
};

const ACCESS: { mode: AccessMode; description: string }[] = [
  {
    mode: "readonly",
    description:
      "The assistant can read, search, and ask questions. It cannot change anything.",
  },
  {
    mode: "confirm",
    description:
      "Reads run freely. Every write pauses here for your approval.",
  },
  {
    mode: "autonomous",
    description:
      "Writes run without asking. Only use this on folders you trust.",
  },
];

export const AccessSection: React.FC<{ session: SessionMeta }> = ({
  session,
}) => {
  const setAccessMode = useSessionIndex((state) => state.setAccessMode);
  const mode = session.accessMode ?? "confirm";
  const active = ACCESS.find((entry) => entry.mode === mode) ?? ACCESS[1];

  const onSelect = (next: AccessMode) => {
    if (next === mode) return;
    setAccessMode(session.id, next);
    recordScopeEvent(session.id, {
      kind: "access",
      title: `Access set to ${accessModeLabel(next)}`,
    });
  };

  return (
    <InspectorSection
      icon={Lock}
      label="Access"
      summary={<span className="text-amber-500">{accessModeLabel(mode)}</span>}
    >
      <div
        role="radiogroup"
        aria-label="Access mode"
        className="grid grid-cols-3 gap-px border border-border bg-border"
      >
        {ACCESS.map((entry) => {
          const selected = entry.mode === mode;
          return (
            <button
              key={entry.mode}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onSelect(entry.mode)}
              className={cn(
                "flex h-[26px] min-w-0 items-center justify-center bg-card px-1 text-[9.5px] font-medium text-muted-foreground outline-none",
                "hover:bg-accent hover:text-foreground",
                "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50",
                selected &&
                  "bg-muted text-amber-500 shadow-[inset_0_-2px_0_var(--color-amber-500)]",
              )}
            >
              <span className="truncate">{accessModeLabel(entry.mode)}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[9.5px] leading-snug text-muted-foreground">
        {active.description}
      </p>
    </InspectorSection>
  );
};
