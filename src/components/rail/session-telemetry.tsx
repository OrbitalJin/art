import { useMemo } from "react";
import { Book, FileText, Link2 } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { useSession } from "@/lib/store/session/data-store";
import type { SessionMeta } from "@/lib/store/session/types";
import { blocksOf, type ChatUIMessage } from "@/lib/ai/chat/message-adapter";
import { formatTokens, useContextUsage } from "@/hooks/use-context-usage";
import { InspectorSection } from "./panel";

type SourceKind = "file" | "link" | "note";

interface Source {
  key: string;
  kind: SourceKind;
  label: string;
  meta: string;
}

const baseName = (path: string): string =>
  path.split(/[\\/]/).filter(Boolean).pop() ?? path;

const hostOf = (url: string): string => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

/**
 * What the last turn actually touched: journal notes the user referenced, plus
 * files and links the assistant's tool calls named. Deliberately generic — the
 * rail reads inputs, it does not need every tool's schema.
 */
const collectSources = (messages: ChatUIMessage[]): Source[] => {
  const found = new Map<string, Source>();

  const lastUser = [...messages]
    .reverse()
    .find((message) => message.role === "user");
  for (const ref of lastUser?.metadata?.refs ?? []) {
    found.set(`note:${ref.id}`, {
      key: `note:${ref.id}`,
      kind: "note",
      label: ref.title,
      meta: "note",
    });
  }

  const lastAssistant = [...messages]
    .reverse()
    .find((message) => message.role === "assistant");

  for (const block of lastAssistant ? blocksOf(lastAssistant) : []) {
    const input = block.input as Record<string, unknown> | null | undefined;
    if (!input || typeof input !== "object") continue;

    const path =
      typeof input.path === "string"
        ? input.path
        : typeof input.file === "string"
        ? input.file
        : undefined;
    if (path) {
      found.set(`file:${path}`, {
        key: `file:${path}`,
        kind: "file",
        label: baseName(path),
        meta: "file",
      });
    }

    const url = typeof input.url === "string" ? input.url : undefined;
    if (url) {
      found.set(`link:${url}`, {
        key: `link:${url}`,
        kind: "link",
        label: hostOf(url),
        meta: "link",
      });
    }
  }

  return [...found.values()].slice(-6);
};

const SourceIcon: Record<SourceKind, typeof FileText> = {
  file: FileText,
  link: Link2,
  note: Book,
};

export const SourcesSection: React.FC<{ session: SessionMeta }> = ({
  session,
}) => {
  const data = useSession(session.id);
  const sources = useMemo(() => collectSources(data?.messages ?? []), [data]);

  return (
    <InspectorSection
      label="Sources"
      summary={sources.length > 0 ? String(sources.length) : "none"}
    >
      {sources.length === 0 ? (
        <p className="text-[11px] leading-snug text-content-secondary">
          Files, links, and notes the assistant touches will appear here.
        </p>
      ) : (
        <div className="flex flex-col gap-1">
          {sources.map((source) => {
            const Icon = SourceIcon[source.kind];
            return (
              <div
                key={source.key}
                className="flex h-7 items-center gap-2 rounded-md px-2 text-[11.5px] text-foreground transition-colors hover:bg-accent"
              >
                <Icon className="size-3 shrink-0 text-content-secondary" />
                <span className="truncate">{source.label}</span>
                <span className="ml-auto shrink-0 font-mono text-3xs text-content-secondary">
                  {source.meta}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </InspectorSection>
  );
};

export const BudgetSection: React.FC<{ session: SessionMeta }> = ({
  session,
}) => {
  const usage = useContextUsage(session);
  const pct = Math.round(usage.pct);
  const warn = usage.pct >= 70;

  const progressClassName = cn(
    "[&_[data-slot=progress-track]]:h-[3px] [&_[data-slot=progress-track]]:bg-muted",
    warn && "[&_[data-slot=progress-indicator]]:bg-amber-500"
  );

  return (
    <InspectorSection label="Budget" summary={`${pct}%`}>
      <div className="flex flex-col gap-1">
        <div className="flex items-baseline justify-between gap-3 font-mono text-3xs">
          <span className="text-content-secondary">Context</span>
          <span className="text-content-tertiary">
            {formatTokens(usage.context)} of {formatTokens(usage.limit)}
          </span>
        </div>
        <Progress
          value={usage.pct}
          className={cn(progressClassName)}
        />
        <div className="mt-0.5 flex items-baseline justify-between gap-3 font-mono text-3xs">
          <span className="text-content-secondary">Total used</span>
          <span className="text-content-tertiary">
            {formatTokens(usage.total)}
          </span>
        </div>
        <div className="flex justify-between font-mono text-3xs text-content-tertiary">
          <span>In {formatTokens(usage.input)}</span>
          <span>Out {formatTokens(usage.output)}</span>
        </div>
        {warn && (
          <p className="mt-1.5 text-2xs leading-snug text-amber-500">
            Long sessions get slower and less accurate. Consider starting a new
            one.
          </p>
        )}
      </div>
    </InspectorSection>
  );
};
