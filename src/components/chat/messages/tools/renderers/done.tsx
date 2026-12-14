import { Check } from "lucide-react";
import { isRecord } from "../shared";
import type { ToolRendererEntry } from "../types";

/** The `done` call is plain text: its summary renders inline, with no ledger row. */
export const renderer: ToolRendererEntry = {
  icon: Check,
  title: "Done",
  surface: "inline",
  summary: (input) =>
    isRecord(input) && typeof input.summary === "string" ? input.summary : null,
};
