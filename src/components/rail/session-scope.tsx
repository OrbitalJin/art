import {
  Book,
  Check,
  Cpu,
  FolderClosed,
  Lock,
  NotebookPen,
  Plus,
  Wrench,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { formatContext } from "@/lib/ai/gateway-catalog";
import { modelDisplayOf } from "@/lib/ai/model-display";
import { MODELS } from "@/lib/ai/models";
import { PERSONAS } from "@/lib/ai/prompts/personas";
import { useModelCatalog } from "@/lib/store/use-model-catalog-store";
import { TOOL_GROUPS } from "@/lib/ai/tool-groups";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { memoryOn, sessionMemoryEnabled } from "@/lib/memory/mode";
import { useMemoryStore } from "@/lib/memory/store";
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
import { RailDisclosure } from "./disclosure";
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
  /** Class for the selected check and title (access modes carry a tone). */
  tone?: string;
  /** Slightly smaller title, used by the denser access list. */
  dense?: boolean;
  onSelect: () => void;
}

/**
 * A compact choice row: the label and description on one tight line each, with
 * a small check at the right edge carrying the selection. No radio chrome, so
 * the list stays dense and reads like a menu rather than a form.
 */
const ChoiceRow: React.FC<ChoiceRowProps> = ({
  title,
  meta,
  description,
  selected,
  disabled,
  tone,
  dense,
  onSelect,
}) => (
  <button
    type="button"
    role="radio"
    aria-checked={selected}
    disabled={disabled}
    onClick={onSelect}
    className={cn(
      "group flex w-full items-center gap-1.5 rounded-[5px] px-1.5 py-1 text-left",
      "outline-none transition-colors",
      "hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50",
      "disabled:pointer-events-none disabled:opacity-50",
      selected && "bg-primary/[0.06]",
    )}
  >
    <span className="flex min-w-0 flex-1 flex-col">
      <span className="flex items-baseline gap-1.5">
        <span
          className={cn(
            dense ? "text-2xs" : "text-xs",
            "font-medium leading-tight",
            selected ? (tone ?? "text-foreground") : "text-foreground/70",
          )}
        >
          {title}
        </span>
        {meta ? (
          <span className="font-mono text-3xs text-muted-foreground/45">
            {meta}
          </span>
        ) : null}
      </span>
      {description ? (
        <span className="truncate text-2xs leading-snug text-muted-foreground/55">
          {description}
        </span>
      ) : null}
    </span>
    <Check
      strokeWidth={2.25}
      aria-hidden
      className={cn(
        "size-3 shrink-0 transition-opacity",
        selected ? (tone ?? "text-primary") : "opacity-0",
      )}
    />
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
    <RailDisclosure id="model" icon={Cpu} label="Model" summary={summary}>
      <div
        role="radiogroup"
        aria-label="Model"
        className="flex flex-col gap-0.5"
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
    </RailDisclosure>
  );
};

export const PersonaSection: React.FC<{ session: SessionMeta }> = ({
  session,
}) => {
  const setPersona = useSessionIndex((state) => state.setPersona);
  const { isSending } = useChatStream(session.id);
  const persona = PERSONAS[session.persona];

  return (
    <RailDisclosure
      id="persona"
      icon={Book}
      label="Persona"
      summary={persona?.label ?? "Default"}
    >
      <div
        role="radiogroup"
        aria-label="Persona"
        className="flex flex-col gap-0.5"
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
    </RailDisclosure>
  );
};

export const MemorySection: React.FC<{ session: SessionMeta }> = ({
  session,
}) => {
  const navigate = useNavigate();
  const memoryMode = useSettingsStore((state) => state.memoryMode);
  const memoryNewSessions = useSettingsStore((state) => state.memoryNewSessions);
  const setMemoryEnabled = useSessionIndex((state) => state.setMemoryEnabled);
  const count = useMemoryStore((state) => state.items.length);
  const enabled = memoryOn(
    memoryMode,
    sessionMemoryEnabled(session, memoryNewSessions),
  );
  const offGlobally = memoryMode === "off";

  const toggle = (value: boolean) => {
    setMemoryEnabled(session.id, value);
    recordScopeEvent(session.id, {
      kind: "tool",
      title: `Memory turned ${value ? "on" : "off"}`,
      detail: value ? undefined : "Private session · no recall or saves",
    });
  };

  return (
    <RailDisclosure
      id="memory"
      icon={NotebookPen}
      label="Memory"
      summary={
        offGlobally ? "Off in Settings" : enabled ? `On · ${count}` : "Private"
      }
    >
      <div className="flex items-center gap-2 px-1.5 py-1">
        <span className="min-w-0 flex-1 text-xs text-foreground/80">
          Memory in this session
        </span>
        <Switch
          size="sm"
          checked={enabled}
          disabled={offGlobally}
          aria-label="Memory in this session"
          onCheckedChange={toggle}
        />
      </div>
      <p className="px-1.5 text-2xs leading-relaxed text-muted-foreground/60">
        {offGlobally
          ? "Memory is off in Settings, so this session stays private."
          : enabled
            ? "Art can recall what it knows and save what matters in this chat."
            : "Private session. Art will not recall or save anything here."}
      </p>
      <button
        type="button"
        onClick={() => navigate("/memory")}
        className="mt-1.5 px-1.5 text-2xs text-muted-foreground/70 underline underline-offset-3 decoration-border outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        Open memory
      </button>
    </RailDisclosure>
  );
};

export const ToolsSection: React.FC<{ session: SessionMeta }> = ({
  session,
}) => {
  const tools = useAgentTools(session, NO_CALLS);
  const count = enabledToolCount(session) - (session.groups?.memory ? 1 : 0);
  const hasFolders = (session.folders?.length ?? 0) > 0;

  const fileGroupDisabled = !hasFolders;

  return (
    <RailDisclosure
      id="tools"
      icon={Wrench}
      label="Tools"
      summary={`${count} on`}
    >
      <div className="flex flex-col">
        {TOOL_GROUPS.filter((group) => group.key !== "memory").map((group) => {
          const Icon = group.icon;
          const enabled =
            group.source === "files"
              ? Boolean(session.groups?.files && hasFolders)
              : session.groups?.[group.key] === true;
          const disabled =
            group.source === "files" && fileGroupDisabled;
          const description = group.description;

          return (
            <div
              key={group.key}
              className="flex min-h-9 items-center gap-2 rounded-[5px] px-2 py-1.5"
            >
              <Icon
                size={12}
                aria-hidden
                className="shrink-0 text-muted-foreground/60"
              />
              <span className="flex min-w-0 flex-1 flex-col gap-px">
                <span className="truncate text-xs text-foreground/80">
                  {group.label}
                </span>
                <span className="truncate text-3xs leading-snug text-muted-foreground/50">
                  {description}
                </span>
              </span>
              <Switch
                size="sm"
                checked={enabled}
                disabled={disabled}
                aria-label={group.label}
                onCheckedChange={(value) =>
                  tools.onToggle(group.key, value)
                }
              />
            </div>
          );
        })}
      </div>

      {!hasFolders && (
        <p className="px-2 pt-1 text-2xs text-muted-foreground/45">
          Add a folder to use file tools.
        </p>
      )}

      {count > 0 && (
        <div className="mt-2 border-t border-border/40 pt-1">
          <button
            type="button"
            onClick={tools.onRevokeAll}
            className="px-1 text-2xs text-muted-foreground/60 outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            Turn all off
          </button>
        </div>
      )}
    </RailDisclosure>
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
    <RailDisclosure
      id="folders"
      icon={FolderClosed}
      label="Folders"
      summary={summary}
    >
      {folders.length === 0 ? (
        <p className="px-2 pb-1 text-2xs leading-snug text-muted-foreground/60">
          Nothing shared yet. The assistant can only read folders you add.
        </p>
      ) : (
        <div className="flex flex-col">
          {folders.map((folder) => (
            <div
              key={folder.id}
              className="flex h-[30px] items-center gap-2 px-1.5 text-xs text-foreground/75"
            >
              <FolderClosed className="size-3 shrink-0 text-muted-foreground/60" />
              <span className="truncate">{folder.name}</span>
              <span className="ml-auto max-w-[52%] truncate font-mono text-3xs text-muted-foreground/50">
                {folder.path}
              </span>
              <button
                type="button"
                aria-label={`Remove ${folder.name}`}
                onClick={() => tools.onRemoveFolder(folder.id)}
                className="text-muted-foreground/50 outline-none hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring/50"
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
        className="mt-1 flex items-center gap-1.5 rounded-[5px] px-1.5 py-1 text-2xs text-foreground/70 outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <Plus className="size-3" />
        Add folder
      </button>
    </RailDisclosure>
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
    <RailDisclosure
      id="access"
      icon={Lock}
      label="Access"
      summary={
        <>
          <span className={cn("size-1.5 rounded-full", tone.dot)} />
          {accessModeLabel(mode)}
        </>
      }
    >
      <div
        role="radiogroup"
        aria-label="Access mode"
        className="flex flex-col gap-0.5"
      >
        {ACCESS.map((entry) => (
          <ChoiceRow
            key={entry.mode}
            title={accessModeLabel(entry.mode)}
            description={entry.description}
            selected={entry.mode === mode}
            tone={ACCESS_MODE_TONES[entry.mode].text}
            dense
            onSelect={() => onSelect(entry.mode)}
          />
        ))}
      </div>
    </RailDisclosure>
  );
};
