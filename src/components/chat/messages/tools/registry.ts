import type { ToolCallBlock } from "@/lib/store/session/types";
import type { FileToolName } from "@/lib/ai/tools/files";
import type { AskUserToolName } from "@/lib/ai/tools/ask-user";
import type { PlanToolName } from "@/lib/ai/tools/plan";
import type { YoutubeToolName } from "@/lib/ai/tools/youtube";
import type {
  NutritionToolName,
  FetchMacrosToolName,
} from "@/lib/ai/tools/nutrition";
import { ASK_USER_TOOL_NAME } from "@/lib/ai/tools/ask-user";
import { PLAN_TOOL_NAME } from "@/lib/ai/tools/plan";
import { READ_SHEET_TOOL_NAME } from "@/lib/ai/tools/sheets";
import { JOURNAL_READ_TOOL_NAME } from "@/lib/ai/tools/journal";
import type { JournalToolName } from "@/lib/ai/tools/journal";
import {
  CREATE_TASKS_TOOL_NAME,
  DELETE_TASKS_TOOL_NAME,
  GET_TASK_TOOL_NAME,
  LIST_TASKS_TOOL_NAME,
  UPDATE_TASK_TOOL_NAME,
} from "@/lib/ai/tools/tasks";
import type { TaskToolName } from "@/lib/ai/tools/tasks";
import {
  SHOW_NUTRITION_TOOL_NAME,
  FETCH_FOOD_MACROS_TOOL_NAME,
} from "@/lib/ai/tools/nutrition";
import {
  LEGACY_MEMORY_FORGET_TOOL_NAME,
  LEGACY_MEMORY_READ_TOOL_NAME,
  LEGACY_MEMORY_SAVE_TOOL_NAME,
  LEGACY_MEMORY_SEARCH_TOOL_NAME,
  LEGACY_MEMORY_UPDATE_TOOL_NAME,
  SHARD_FORGET_TOOL_NAME,
  SHARD_READ_TOOL_NAME,
  SHARD_SAVE_TOOL_NAME,
  SHARD_SEARCH_TOOL_NAME,
  SHARD_UPDATE_TOOL_NAME,
} from "@/lib/ai/tools/memory";
import type { ToolRendererEntry, ToolSurface } from "./types";
import { renderer as copyPath } from "./renderers/files/copy-path";
import { renderer as editFile } from "./renderers/files/edit-file";
import { renderer as grepFiles } from "./renderers/files/grep-files";
import { renderer as listFolder } from "./renderers/files/list-folder";
import { renderer as listFolders } from "./renderers/files/list-folders";
import { renderer as listTree } from "./renderers/files/list-tree";
import { renderer as makeDir } from "./renderers/files/make-dir";
import { renderer as movePath } from "./renderers/files/move-path";
import { renderer as readFile } from "./renderers/files/read-file";
import { renderer as readImage } from "./renderers/files/read-image";
import { renderer as readPdf } from "./renderers/files/read-pdf";
import { renderer as removePath } from "./renderers/files/remove-path";
import { renderer as searchFiles } from "./renderers/files/search-files";
import { renderer as stat } from "./renderers/files/stat";
import { renderer as writeFile } from "./renderers/files/write-file";
import { renderer as fetchUrl } from "./renderers/search/fetch-url";
import { renderer as newsSearch } from "./renderers/search/news-search";
import { renderer as webSearch } from "./renderers/search/web-search";
import { renderer as planWrite } from "./renderers/plan/plan-write";
import { renderer as askUser } from "./renderers/ask-user/ask-user";
import { renderer as readSheet } from "./renderers/googlesheets/read-sheet";
import { renderer as transcript } from "./renderers/youtube/transcript";
import { renderer as nutrition } from "./renderers/nutrition/nutrition";
import { renderer as fetchMacros } from "./renderers/nutrition/fetch-macros";
import { readRenderer as journalRead } from "./renderers/journal/journal";
import { renderer as listTasks } from "./renderers/tasks/list-tasks";
import { renderer as getTask } from "./renderers/tasks/get-task";
import { renderer as createTasks } from "./renderers/tasks/create-tasks";
import { renderer as updateTask } from "./renderers/tasks/update-task";
import { renderer as deleteTasks } from "./renderers/tasks/delete-tasks";
import { renderer as memorySearch } from "./renderers/memory/search";
import { renderer as memoryRead } from "./renderers/memory/read";
import { renderer as memoryUpdate } from "./renderers/memory/update";
import { renderer as memoryForget } from "./renderers/memory/forget";
import { renderer as memorySave } from "./renderers/memory/save";
import { renderer as done } from "./renderers/done";
import { genericRenderer } from "./renderers/generic";

const fileRenderers = {
  list_folders: listFolders,
  list_folder: listFolder,
  search_files: searchFiles,
  grep_files: grepFiles,
  list_tree: listTree,
  read_file: readFile,
  read_image: readImage,
  read_pdf: readPdf,
  stat,
  write_file: writeFile,
  edit_file: editFile,
  make_dir: makeDir,
  remove_path: removePath,
  move_path: movePath,
  copy_path: copyPath,
} satisfies Record<FileToolName, ToolRendererEntry>;

const askUserRenderers = {
  [ASK_USER_TOOL_NAME]: askUser,
} satisfies Record<AskUserToolName, ToolRendererEntry>;

const planRenderers = {
  [PLAN_TOOL_NAME]: planWrite,
} satisfies Record<PlanToolName, ToolRendererEntry>;

const nutritionRenderers = {
  [SHOW_NUTRITION_TOOL_NAME]: nutrition,
} satisfies Record<NutritionToolName, ToolRendererEntry>;

const fetchMacrosRenderers = {
  [FETCH_FOOD_MACROS_TOOL_NAME]: fetchMacros,
} satisfies Record<FetchMacrosToolName, ToolRendererEntry>;

const youtubeRenderers = {
  youtube_transcript: transcript,
} satisfies Record<YoutubeToolName, ToolRendererEntry>;

const searchRenderers = {
  web_search: webSearch,
  fetch_page: fetchUrl,
  news_search: newsSearch,
} satisfies Record<string, ToolRendererEntry>;

const googlesheetsRenderers = {
  [READ_SHEET_TOOL_NAME]: readSheet,
} satisfies Record<string, ToolRendererEntry>;

const journalRenderers = {
  [JOURNAL_READ_TOOL_NAME]: journalRead,
} satisfies Record<JournalToolName, ToolRendererEntry>;

const taskRenderers = {
  [LIST_TASKS_TOOL_NAME]: listTasks,
  [GET_TASK_TOOL_NAME]: getTask,
  [CREATE_TASKS_TOOL_NAME]: createTasks,
  [UPDATE_TASK_TOOL_NAME]: updateTask,
  [DELETE_TASKS_TOOL_NAME]: deleteTasks,
} satisfies Record<TaskToolName, ToolRendererEntry>;

/**
 * Both the active `shard_*` names and the retired `memory_*` names resolve to
 * the same renderer, so a historical transcript shows one card, not two.
 */
const memoryRenderers = {
  [SHARD_SEARCH_TOOL_NAME]: memorySearch,
  [LEGACY_MEMORY_SEARCH_TOOL_NAME]: memorySearch,
  [SHARD_READ_TOOL_NAME]: memoryRead,
  [LEGACY_MEMORY_READ_TOOL_NAME]: memoryRead,
  [SHARD_UPDATE_TOOL_NAME]: memoryUpdate,
  [LEGACY_MEMORY_UPDATE_TOOL_NAME]: memoryUpdate,
  [SHARD_FORGET_TOOL_NAME]: memoryForget,
  [LEGACY_MEMORY_FORGET_TOOL_NAME]: memoryForget,
  [SHARD_SAVE_TOOL_NAME]: memorySave,
  [LEGACY_MEMORY_SAVE_TOOL_NAME]: memorySave,
} satisfies Record<string, ToolRendererEntry>;

/**
 * The single tool-name → renderer map. `satisfies Record<string, …>` checks
 * every value is a renderer entry.
 */
const TOOL_RENDERERS = {
  ...fileRenderers,
  ...searchRenderers,
  ...askUserRenderers,
  ...planRenderers,
  ...googlesheetsRenderers,
  ...journalRenderers,
  ...taskRenderers,
  ...memoryRenderers,
  ...youtubeRenderers,
  ...nutritionRenderers,
  ...fetchMacrosRenderers,
  done,
} satisfies Record<string, ToolRendererEntry>;

const entries: Record<string, ToolRendererEntry> = TOOL_RENDERERS;

/**
 * An ask call is awaiting an answer until it has a result, a denial, or an
 * error. While it waits the user answers it; afterwards the answer is in the
 * tool result.
 */
const awaitingAnswer = (block: ToolCallBlock): boolean =>
  block.state === "executing" &&
  block.output === undefined &&
  block.approval?.status !== "rejected";

/**
 * The surface a call renders on, resolved once from the entry's declared
 * `surface` or, when absent, from its `consequence`. An `ask` tool is the
 * interactive question only while the call awaits an answer; an answered,
 * skipped, denied, or failed ask is a result card.
 */
const surfaceOf = (
  entry: ToolRendererEntry,
  block: ToolCallBlock,
): ToolSurface => {
  if (entry.surface) return entry.surface;
  switch (entry.consequence) {
    case "ask":
      return awaitingAnswer(block) ? "question" : "card";
    case "result":
      return "card";
    default:
      return "ledger";
  }
};

/** A tool call resolved once: its renderer, surface, and schema-parsed input/output. */
export interface ResolvedTool {
  entry: ToolRendererEntry;
  block: ToolCallBlock;
  input: unknown;
  output: unknown;
  surface: ToolSurface;
}

const parse = (
  schema: ToolRendererEntry["inputSchema"],
  value: unknown,
): unknown => {
  if (!schema) return value ?? null;
  const parsed = schema.safeParse(value);
  return parsed.success ? parsed.data : null;
};

export const resolveTool = (block: ToolCallBlock): ResolvedTool => {
  const entry = entries[block.toolName] ?? genericRenderer;
  return {
    entry,
    block,
    input: parse(entry.inputSchema, block.input),
    output: parse(entry.outputSchema, block.output),
    surface: surfaceOf(entry, block),
  };
};
