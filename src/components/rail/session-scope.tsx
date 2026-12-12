import {
  Book,
  Circle,
  CircleDot,
  Cpu,
  FolderClosed,
  Lock,
  Plus,
  Wrench,
  X,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { MODELS } from "@/lib/ai/models";
import { PERSONAS } from "@/lib/ai/prompts/personas";
import { TOOL_GROUPS } from "@/lib/ai/tool-groups";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { recordScopeEvent } from "@/lib/store/session/commands";
import { useHasKey, useKeysLoading } from "@/lib/store/use-settings-store";
import {
  ACCESS_MODE_TONES,
  accessModeLabel,
  type AccessMode,
  type SessionMeta,
  type ToolCallBlock,
} from "@/lib/store/session/types";
import { useChatStream } from "@/hooks/use-chat-stream";
import { useAgentTools } from "@/components/chat/composer/agent/use-agent-tools";
import { KeyNotice } from "@/components/chat/composer/key-notice";
import { useKeyNotice } from "@/components/chat/composer/use-key-notice";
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
  onSelect: () => void;
}

/**
 * A radio choice: the dot carries the state, the row tint stays neutral, and
 * nothing depends on a left border to say "selected".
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
      "flex w-full items-start gap-2 rounded-[6px] px-2 py-[7px] text-left",
      "outline-none transition-colors",
      "hover:bg-accent/30 focus-visible:ring-2 focus-visible:ring-ring/50",
      "disabled:pointer-events-none disabled:opacity-50",
      selected && "bg-primary/[0.06]",
    )}
  >
    {selected ? (
      <CircleDot
        strokeWidth={2}
        className="mt-px size-3.5 shrink-0 text-primary"
      />
    ) : (
      <Circle
        strokeWidth={1.5}
        className="mt-px size-3.5 shrink-0 text-muted-foreground/35"
      />
    )}
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="flex items-baseline gap-1.5">
        <span
          className={cn(
            "text-[12px] font-medium",
            selected ? "text-foreground" : "text-foreground/75",
          )}
        >
          {title}
        </span>
        {meta ? (
          <span className="font-mono text-[9px] text-muted-foreground/45">
            {meta}
          </span>
        ) : null}
      </span>
      {description ? (
        <span className="line-clamp-2 text-[10.5px] leading-snug text-muted-foreground/60">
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
  const model = MODELS.find((entry) => entry.id === session.modelId);

  return (
    <RailDisclosure
      id="model"
      icon={Cpu}
      label="Model"
      summary={`${model?.displayName ?? "Model"} · 1M`}
    >
      <div
        role="radiogroup"
        aria-label="Model"
        className="flex flex-col gap-0.5"
      >
        {MODELS.map((entry) => (
          <ChoiceRow
            key={entry.id}
            title={entry.displayName}
            meta="1M"
            description={entry.description}
            selected={entry.id === model?.id}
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

export const ToolsSection: React.FC<{ session: SessionMeta }> = ({
  session,
}) => {
  const tools = useAgentTools(session, NO_CALLS);
  const hasExa = useHasKey("exa");
  const keysLoading = useKeysLoading();
  const keyNotice = useKeyNotice();
  const count = enabledToolCount(session);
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
        {TOOL_GROUPS.map((group) => {
          const Icon = group.icon;
          const enabled =
            group.source === "files"
              ? Boolean(session.groups?.files && hasFolders)
              : session.groups?.[group.key] === true;
          const needsKey = group.requiresKey === "exa" && !hasExa;
          const disabled = needsKey || (group.source === "files" && fileGroupDisabled);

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
                <span className="truncate text-[11.5px] text-foreground/80">
                  {group.label}
                </span>
                <span className="truncate text-[9.5px] leading-snug text-muted-foreground/50">
                  {group.description}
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
        <p className="px-2 pt-1 text-[10px] text-muted-foreground/45">
          Add a folder to use file tools.
        </p>
      )}

      {!hasExa && !keysLoading && (
        <KeyNotice className="mt-1 rounded-md border border-amber-500/20 bg-amber-500/5 px-2 py-1.5 text-[10px] leading-snug">
          {keyNotice} to use web tools.
        </KeyNotice>
      )}

      {count > 0 && (
        <div className="mt-2 border-t border-border/40 pt-1">
          <button
            type="button"
            onClick={tools.onRevokeAll}
            className="px-1 text-[10.5px] text-muted-foreground/60 outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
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
        <p className="px-2 pb-1 text-[10.5px] leading-snug text-muted-foreground/60">
          Nothing shared yet. The assistant can only read folders you add.
        </p>
      ) : (
        <div className="flex flex-col">
          {folders.map((folder) => (
            <div
              key={folder.id}
              className="flex h-[30px] items-center gap-2 px-1.5 text-[11.5px] text-foreground/75"
            >
              <FolderClosed className="size-3 shrink-0 text-muted-foreground/60" />
              <span className="truncate">{folder.name}</span>
              <span className="ml-auto max-w-[52%] truncate font-mono text-[9.5px] text-muted-foreground/50">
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
        className="mt-1 flex items-center gap-1.5 rounded-[5px] px-1.5 py-1 text-[10.5px] text-foreground/70 outline-none transition-colors hover:bg-accent/30 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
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
                "flex w-full items-start gap-2 rounded-[6px] px-2 py-[7px] text-left",
                "outline-none transition-colors",
                "hover:bg-accent/30 focus-visible:ring-2 focus-visible:ring-ring/50",
                selected && "bg-primary/[0.06]",
              )}
            >
              {selected ? (
                <CircleDot
                  strokeWidth={2}
                  className={cn("mt-px size-3.5 shrink-0", entryTone.text)}
                />
              ) : (
                <Circle
                  strokeWidth={1.5}
                  className="mt-px size-3.5 shrink-0 text-muted-foreground/35"
                />
              )}
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span
                  className={cn(
                    "text-[11.5px] font-medium",
                    selected ? entryTone.text : "text-foreground/75",
                  )}
                >
                  {accessModeLabel(entry.mode)}
                </span>
                <span className="line-clamp-2 text-[10.5px] leading-snug text-muted-foreground/60">
                  {entry.description}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </RailDisclosure>
  );
};
