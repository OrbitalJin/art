import { getVersion } from "@tauri-apps/api/app";
import { toast } from "sonner";
import { MODELS, type ModelId } from "@/lib/ai/models";
import { DEFAULT_PERSONA, PERSONAS, type PersonaId } from "@/lib/ai/prompts/personas";
import type {
  ChatUIMessage,
  LegacyMessage,
  LegacyPart,
} from "@/lib/ai/chat/message-adapter";
import { writeSessionData } from "@/lib/store/session/adapter";
import {
  SESSION_FILE_VERSION,
  isStoredSession,
  toStoredSession,
  uiMessagesOf,
  type SessionFile,
} from "@/lib/store/session/stored";
import { sessionDataStore } from "@/lib/store/session/data-store";
import { defaultGroups } from "@/lib/store/session/meta";
import { useSessionIndex } from "@/lib/store/session/index-store";
import type {
  AccessMode,
  ChatAttachment,
  ScopeEvent,
  SessionMeta,
  ToolCallBlock,
} from "@/lib/store/session/types";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { dateStamp, saveJsonFile, slugify } from "./file";
import {
  asArray,
  asBoolean,
  asNumber,
  asString,
  isRecord,
  readEnvelope,
} from "./parse";

const SESSION_FORMAT = "art.session";

const ACCESS_MODES: readonly AccessMode[] = ["readonly", "confirm", "autonomous"];
const PART_TYPES = ["text", "reasoning", "tool-call"] as const;
const TOOL_STATES = ["executing", "result", "error"] as const;

const validModel = (value: unknown): ModelId | null => {
  const id = asString(value);
  return id && MODELS.some((model) => model.id === id) ? (id as ModelId) : null;
};

const validPersona = (value: unknown): PersonaId | null => {
  const id = asString(value);
  return id && id in PERSONAS ? (id as PersonaId) : null;
};

const readGroups = (value: unknown): SessionMeta["groups"] => {
  const groups = defaultGroups();
  const raw = isRecord(value) ? value : {};
  for (const key of Object.keys(groups) as (keyof typeof groups)[]) {
    groups[key] = asBoolean(raw[key]);
  }
  return groups;
};

const readAttachments = (value: unknown): ChatAttachment[] => {
  const attachments: ChatAttachment[] = [];
  for (const entry of asArray(value)) {
    if (!isRecord(entry)) continue;
    const id = asString(entry.id);
    const name = asString(entry.name);
    const mimeType = asString(entry.mimeType);
    const url = asString(entry.url);
    if (!id || !name || !mimeType || !url) continue;
    attachments.push({
      id,
      name,
      mimeType,
      size: asNumber(entry.size) ?? 0,
      url,
    });
  }
  return attachments;
};

const readPart = (value: unknown): LegacyPart | null => {
  if (!isRecord(value)) return null;
  const type = asString(value.type);
  if (!PART_TYPES.includes(type as (typeof PART_TYPES)[number])) return null;

  if (type === "text" || type === "reasoning") {
    const text = asString(value.text);
    return text === null ? null : { type, text };
  }

  const id = asString(value.id);
  const toolName = asString(value.toolName);
  if (!id || !toolName) return null;

  const state = asString(value.state) as ToolCallBlock["state"] | null;
  return {
    type: "tool-call",
    id,
    toolName,
    input: value.input,
    state: state && TOOL_STATES.includes(state) ? state : "result",
    output: value.output,
  };
};

const readToolCalls = (value: unknown): ToolCallBlock[] | undefined => {
  const calls: ToolCallBlock[] = [];
  for (const entry of asArray(value)) {
    const part = readPart({ ...(isRecord(entry) ? entry : {}), type: "tool-call" });
    if (!part || part.type !== "tool-call") continue;
    calls.push({
      id: part.id,
      toolName: part.toolName,
      input: part.input,
      state: part.state,
      output: part.output,
    });
  }
  return calls.length > 0 ? calls : undefined;
};

const readMessages = (value: unknown): LegacyMessage[] => {
  const messages: LegacyMessage[] = [];

  for (const entry of asArray(value)) {
    if (!isRecord(entry)) continue;
    const role = asString(entry.role);
    if (role !== "user" && role !== "assistant") continue;

    const attachments = readAttachments(entry.attachments);
    const hasParts = Array.isArray(entry.parts);
    const parts = asArray(entry.parts)
      .map(readPart)
      .filter((part): part is LegacyPart => part !== null);

    messages.push({
      id: asString(entry.id) ?? crypto.randomUUID(),
      role,
      parts,
      // Parts are the single source of tool calls; only an old export that has
      // no `parts` at all falls back to its stored `toolCalls`.
      toolCalls: hasParts ? undefined : readToolCalls(entry.toolCalls),
      status:
        asString(entry.status) === "aborted" ||
        asString(entry.status) === "error"
          ? (asString(entry.status) as LegacyMessage["status"])
          : "complete",
      modelId: validModel(entry.modelId) ?? undefined,
      reasoning: asString(entry.reasoning) ?? undefined,
      attachments: attachments.length > 0 ? attachments : undefined,
      refs: asArray(entry.refs).flatMap((ref) => {
        if (!isRecord(ref)) return [];
        const id = asString(ref.id);
        const title = asString(ref.title);
        return id && title ? [{ id, title }] : [];
      }),
      tokenUsage: {
        input: asNumber(isRecord(entry.tokenUsage) ? entry.tokenUsage.input : null) ?? 0,
        output: asNumber(isRecord(entry.tokenUsage) ? entry.tokenUsage.output : null) ?? 0,
      },
      createdAt: asNumber(entry.createdAt) ?? undefined,
    });
  }

  return messages;
};

const readEvents = (value: unknown): ScopeEvent[] | undefined => {
  const events: ScopeEvent[] = [];
  for (const entry of asArray(value)) {
    if (!isRecord(entry)) continue;
    const kind = asString(entry.kind);
    const id = asString(entry.id);
    const title = asString(entry.title);
    if (!id || !title || !kind) continue;
    if (kind !== "folder" && kind !== "tool" && kind !== "access") continue;
    events.push({
      id,
      at: asNumber(entry.at) ?? 0,
      kind: kind as ScopeEvent["kind"],
      title,
      detail: asString(entry.detail) ?? undefined,
    });
  }
  return events.length > 0 ? events : undefined;
};

export const readSessionFile = (
  text: string,
): {
  meta: Record<string, unknown>;
  session: { messages: ChatUIMessage[]; events?: ScopeEvent[] };
} => {
  const root = readEnvelope(text);
  if (root.format !== SESSION_FORMAT) {
    throw new Error("That file is not an Art session.");
  }

  const data = root.data;
  if (!isRecord(data) || !isRecord(data.meta)) {
    throw new Error("That file is missing its session.");
  }

  const session = isRecord(data.session) ? data.session : {};
  // The session payload carries the schema version; the envelope carries the
  // export-format version. Honour either so a re-serialised v2 file is not
  // mistaken for v1. An unversioned file is a v1 export, whose messages are
  // normalised before `legacyToUI` sees them.
  const versioned: SessionFile = {
    version: asNumber(session.version) ?? asNumber(root.version) ?? 1,
    messages: asArray(session.messages) as ChatUIMessage[],
  };
  const file: SessionFile = isStoredSession(versioned)
    ? versioned
    : { messages: readMessages(session.messages) };

  return {
    meta: data.meta,
    session: {
      messages: uiMessagesOf(file),
      events: readEvents(session.events),
    },
  };
};

export const exportSessionFile = async (id: string): Promise<void> => {
  const meta = useSessionIndex.getState().getMeta(id);
  if (!meta) throw new Error("Session not found.");

  await sessionDataStore.getState().ensure(id);
  const data = sessionDataStore.getState().cache[id] ?? { messages: [] };

  const cleanMeta: SessionMeta = { ...meta };
  delete cleanMeta.folders;

  const path = await saveJsonFile(
    `art-session-${slugify(meta.title, "session")}-${dateStamp()}.json`,
    {
      format: SESSION_FORMAT,
      version: SESSION_FILE_VERSION,
      exportedAt: new Date().toISOString(),
      appVersion: await getVersion().catch(() => null),
      // The current session file shape, as-is: UI messages and their metadata.
      data: { meta: cleanMeta, session: toStoredSession(data) },
    },
  );

  if (path) toast.success("Session exported");
};

/**
 * Add a session from an exported file. Keeps its id when free so a restore on
 * a fresh install lines up; otherwise the import becomes a copy under a new
 * id. Machine-bound scope (folders) is dropped, and any model or persona this
 * build does not know falls back to the current defaults.
 */
export const importSessionFile = async (
  text: string,
): Promise<{ id: string; title: string }> => {
  const { meta: raw, session } = readSessionFile(text);
  const index = useSessionIndex.getState();

  const rawId = asString(raw.id);
  const id =
    rawId && !index.sessions.some((entry) => entry.id === rawId)
      ? rawId
      : crypto.randomUUID();

  const accessMode = asString(raw.accessMode) as AccessMode | null;
  const created = asNumber(raw.createdAt) ?? Date.now();
  const now = Date.now();

  const branchOf = asString(raw.branchOf);

  const meta: SessionMeta = {
    id,
    title: (asString(raw.title) ?? "").trim() || "Imported session",
    accessMode:
      accessMode && ACCESS_MODES.includes(accessMode) ? accessMode : "confirm",
    groups: readGroups(raw.groups),
    modelId: validModel(raw.modelId) ?? useSettingsStore.getState().defaultModel,
    persona: validPersona(raw.persona) ?? DEFAULT_PERSONA,
    branchOf:
      branchOf &&
      branchOf !== rawId &&
      index.sessions.some((entry) => entry.id === branchOf)
        ? branchOf
        : undefined,
    archived: asBoolean(raw.archived) || undefined,
    pinned: asBoolean(raw.pinned) || undefined,
    settledAt: asNumber(raw.settledAt) ?? undefined,
    createdAt: Math.min(created, now),
    updatedAt: Math.min(asNumber(raw.updatedAt) ?? now, now),
    titleGenerated: true,
  };

  await writeSessionData(id, {
    messages: session.messages,
    events: session.events,
  });
  await sessionDataStore.getState().ensure(id);
  index.addMeta(meta);

  return { id, title: meta.title };
};
