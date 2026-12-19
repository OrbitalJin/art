import { getVersion } from "@tauri-apps/api/app";
import { toast } from "sonner";
import {
  isModelIdAllowed,
  isValidModelId,
  type ModelId,
} from "@/lib/ai/models";
import { DEFAULT_PERSONA, PERSONAS, type PersonaId } from "@/lib/ai/prompts/personas";
import type { ChatUIMessage } from "@/lib/ai/chat/message-adapter";
import { writeSessionData } from "@/lib/store/session/adapter";
import {
  SESSION_FILE_VERSION,
  toStoredSession,
  uiMessagesOf,
} from "@/lib/store/session/stored";
import { sessionDataStore } from "@/lib/store/session/data-store";
import { defaultGroups } from "@/lib/store/session/meta";
import { useSessionIndex } from "@/lib/store/session/index-store";
import type {
  AccessMode,
  ScopeEvent,
  SessionMeta,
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
const validModel = (value: unknown): ModelId | null => {
  const id = asString(value);
  return id && isValidModelId(id) && isModelIdAllowed(id) ? id : null;
};

const validPersona = (value: unknown): PersonaId | null => {
  const id = asString(value);
  return id && id in PERSONAS ? (id as PersonaId) : null;
};

export const readGroups = (
  value: unknown,
  memoryFallback = true,
): SessionMeta["groups"] => {
  const groups = defaultGroups();
  const raw = isRecord(value) ? value : {};
  for (const key of Object.keys(groups) as (keyof typeof groups)[]) {
    groups[key] = asBoolean(raw[key]);
  }
  // Files exported before memory became a group only carry `memoryEnabled`;
  // undefined meant on. An explicit group in the file wins.
  groups.memory = typeof raw.memory === "boolean" ? raw.memory : memoryFallback;
  return groups;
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
  // export-format version. Honour either.
  const version = asNumber(session.version) ?? asNumber(root.version) ?? 0;
  if (version < SESSION_FILE_VERSION) {
    throw new Error(
      "That file was exported by an older version of Art and cannot be imported.",
    );
  }

  return {
    meta: data.meta,
    session: {
      messages: uiMessagesOf({
        version,
        messages: asArray(session.messages) as ChatUIMessage[],
      }),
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
    groups: readGroups(raw.groups, raw.memoryEnabled !== false),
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
