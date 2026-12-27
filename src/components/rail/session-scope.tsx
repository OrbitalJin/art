import { FolderClosed, Plus, X } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { formatContext } from "@/lib/ai/gateway-catalog";
import { modelDisplayOf } from "@/lib/ai/model-display";
import { MODELS } from "@/lib/ai/models";
import { useModelCatalog } from "@/lib/store/use-model-catalog-store";
import { TOOL_GROUPS } from "@/lib/ai/tool-groups";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { recordScopeEvent } from "@/lib/store/session/commands";
import {
  ACCESS_MODE_TONES,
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
        <span className="text-[11.5px] font-medium leading-tight text-foreground">
          {title}
        </span>
        {meta ? (
          <span className="font-mono text-3xs text-muted-foreground">
            {meta}
          </span>
        ) : null}
      </span>
      {description ? (
        <span className="truncate text-[11px] leading-snug text-muted-foreground">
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
    <InspectorSection label="Model" summary={summary}>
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

export const ToolsSection: React.FC<{ session: SessionMeta }> = ({
  session,
}) => {
  const tools = useAgentTools(session, NO_CALLS);
  const count =
    enabledToolCount(session) -
    (session.groups?.memory ? 1 : 0) -
    ((session.folders?.length ?? 0) > 0 ? 1 : 0);

  return (
    <InspectorSection label="Tools" summary={`${count} on`}>
      <div className="flex flex-col gap-1">
        {TOOL_GROUPS.filter(
          (group) => group.key !== "memory" && group.source !== "files",
        ).map((group) => {
          const Icon = group.icon;
          const enabled = session.groups?.[group.key] === true;
          const description = group.description;

          return (
            <div
              key={group.key}
              className="flex min-h-9 items-center gap-2 py-1.5"
            >
              <Icon
                size={12}
                aria-hidden
                className="shrink-0 text-muted-foreground"
              />
              <span className="flex min-w-0 flex-1 flex-col gap-px">
                <span className="truncate text-[11.5px] text-foreground">
                  {group.label}
                </span>
                <span className="truncate text-[11px] leading-snug text-muted-foreground">
                  {description}
                </span>
              </span>
              <Switch
                size="sm"
                checked={enabled}
                aria-label={group.label}
                onCheckedChange={(value) => tools.onToggle(group.key, value)}
              />
            </div>
          );
        })}
      </div>

      {count > 0 && (
        <div className="mt-2 border-t border-border pt-1">
          <button
            type="button"
            onClick={tools.onRevokeAll}
            className="text-[11px] text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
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

  const addButton = (
    <button
      type="button"
      onClick={tools.onAddFolder}
      aria-label="Add folder"
      title="Add folder"
      className="inline-flex size-5 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
    >
      <Plus className="size-3" />
    </button>
  );

  return (
    <InspectorSection
      label="Folders"
      summary={
        <>
          {folders.length > 0 ? (
            <span className="truncate">{summary}</span>
          ) : null}
          {addButton}
        </>
      }
    >
      {folders.length === 0 ? (
        <p className="text-[11px] leading-snug text-muted-foreground">
          Nothing shared yet. The assistant can only read folders you add.
        </p>
      ) : (
        <div className="flex flex-col gap-1">
          {folders.map((folder) => (
            <div
              key={folder.id}
              className="flex h-7 items-center gap-2 rounded-md px-2 text-[11.5px] text-foreground transition-colors hover:bg-accent"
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
  const tone = ACCESS_MODE_TONES[mode];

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
      label="Access"
      summary={<span className={tone.text}>{accessModeLabel(mode)}</span>}
    >
      <div
        role="radiogroup"
        aria-label="Access mode"
        className="grid grid-cols-3 gap-px border border-border bg-border"
      >
        {ACCESS.map((entry) => {
          const selected = entry.mode === mode;
          const entryTone = ACCESS_MODE_TONES[entry.mode];
          return (
            <button
              key={entry.mode}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onSelect(entry.mode)}
              className={cn(
                "flex h-[26px] min-w-0 items-center justify-center bg-card px-1 text-[9.5px] font-medium text-muted-foreground outline-none",
                "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50",
                selected
                  ? cn(
                      entryTone.fill,
                      entryTone.text,
                      "shadow-[inset_0_-2px_0_0_currentColor]",
                    )
                  : "hover:bg-accent hover:text-foreground",
              )}
            >
              <span className="truncate">{accessModeLabel(entry.mode)}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
        {active.description}
      </p>
    </InspectorSection>
  );
};
