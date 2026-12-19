import type { ToolSet } from "ai";
import { askUserTools } from "@/lib/ai/tools/ask-user";
import { doneTools } from "@/lib/ai/tools/done";
import { searchTools } from "@/lib/ai/tools/exa";
import { fileTools } from "@/lib/ai/tools/files";
import { journalTools } from "@/lib/ai/tools/journal";
import { legacyMemoryTools, shardTools } from "@/lib/ai/tools/memory";
import { fetchMacrosTools, nutritionTools } from "@/lib/ai/tools/nutrition";
import { planTools } from "@/lib/ai/tools/plan";
import { sheetsTools } from "@/lib/ai/tools/sheets";
import { tasksTools } from "@/lib/ai/tools/tasks";
import { youtubeTools } from "@/lib/ai/tools/youtube";

/**
 * Every tool the runtime knows about, built once so the SDK can validate and
 * convert UI messages whose tool set may not match this turn's active tools:
 * history validation and conversion need a definition for any tool a session
 * may contain, not just the ones this turn runs. Execution always uses the
 * per-turn set from `toolsFor`; nothing executes from here.
 *
 * Signal and session-bound tools get placeholder deps: they are never executed
 * from here.
 *
 * The retired `memory_*` aliases are validation-only and are excluded from the
 * drift comparison. `chat-tools.test.ts` compares the active map with a
 * fully-enabled per-turn map, so a tool added to one and not the other fails a
 * test rather than a session.
 */
export const CHAT_TOOLS = {
  ...searchTools(),
  ...nutritionTools(),
  ...fetchMacrosTools(),
  ...journalTools(),
  ...shardTools(),
  // Retired names keep historical transcripts validating and converting.
  ...legacyMemoryTools(),
  ...tasksTools(),
  ...planTools(""),
  ...askUserTools(""),
  ...doneTools(),
  ...youtubeTools(),
  ...sheetsTools(),
  ...fileTools({ roots: [] }),
} satisfies ToolSet;

export type ChatTools = typeof CHAT_TOOLS;
