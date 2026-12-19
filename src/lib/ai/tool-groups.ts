import type { LucideIcon } from "lucide-react";
import {
  NotebookPen,
  FolderClosed,
  ListTodo,
  MessageCircleQuestion,
  Route,
  Table,
} from "lucide-react";
import { READ_SHEET_TOOL_NAME } from "@/lib/ai/tools/sheets";
import { TbBrandYoutube } from "react-icons/tb";
import type { IconType } from "react-icons";

export type Source = "local" | "files";

export interface ToolGroup {
  key: string;
  label: string;
  description: string;
  source: Source;
  icon: LucideIcon | IconType;
}

export const TOOL_GROUPS = [
  {
    key: "plan",
    label: "Plan",
    description: "Plan multi-step work",
    source: "local",
    icon: Route,
  },
  {
    key: "files",
    label: "Files",
    description: "Read & write local folders",
    source: "files",
    icon: FolderClosed,
  },
  {
    key: "tasks",
    label: "Tasks",
    description: "Read & edit the task board",
    source: "local",
    icon: ListTodo,
  },
  {
    key: "askUser",
    label: "Ask User",
    description: "Ask clarifying questions with choices",
    source: "local",
    icon: MessageCircleQuestion,
  },
  {
    key: "memory",
    label: "Memory",
    description: "Recall & save shards",
    source: "local",
    icon: NotebookPen,
  },
  {
    key: "youtube",
    label: "YouTube",
    description: "Pull video transcripts",
    source: "local",
    icon: TbBrandYoutube,
  },
  {
    key: READ_SHEET_TOOL_NAME,
    label: "Google Sheets",
    description: "Read data from a shared sheet link",
    source: "local",
    icon: Table,
  },
] as const satisfies readonly ToolGroup[];

/** Every group a session can switch on, derived from `TOOL_GROUPS`. */
export type ToolGroupKey = (typeof TOOL_GROUPS)[number]["key"];
