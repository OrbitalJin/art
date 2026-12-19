import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, Pencil, Pin, PinOff, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate, formatDateAsAgo } from "@/lib/utils";
import { sourceHref, sourceLabel } from "@/lib/memory/query";
import { promptPreview } from "@/lib/memory/retrieval";
import type { MemoryItem } from "@/lib/memory/types";
import { IMPORTANCE_LABELS, KIND_LABELS, STATUS_LABELS } from "./labels";

interface MemoryInspectorProps {
  item: MemoryItem;
  related: MemoryItem[];
  onSelectRelated: (item: MemoryItem) => void;
  onPin: () => void;
  onEdit: () => void;
  onForget: () => void;
}

const Meta = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex items-start justify-between gap-3 py-1.5">
    <dt className="text-xs text-muted-foreground">{label}</dt>
    <dd className="min-w-0 text-right text-xs">{children}</dd>
  </div>
);

export const MemoryInspector = ({
  item,
  related,
  onSelectRelated,
  onPin,
  onEdit,
  onForget,
}: MemoryInspectorProps) => {
  const href = sourceHref(item);

  return (
    <aside
      aria-label="Memory details"
      className="overflow-hidden rounded-xl border border-border/50 bg-card"
    >
      <div className="border-b border-border/50 px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs text-muted-foreground">{item.id}</span>
          <div className="flex items-center gap-1.5">
            {item.pinned ? (
              <Pin aria-label="Pinned" className="size-3 text-primary" />
            ) : null}
            <Badge className="bg-muted text-muted-foreground">
              {KIND_LABELS[item.kind]}
            </Badge>
            {item.status !== "active" ? <Badge>{STATUS_LABELS[item.status]}</Badge> : null}
          </div>
        </div>
        <h2 className="mt-2 text-sm leading-snug font-medium">{item.statement}</h2>
        {item.detail ? (
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {item.detail}
          </p>
        ) : null}
      </div>

      <div className="px-3 py-2">
        <dl className="divide-y divide-border/50">
          <Meta label="Source">
            {href ? (
              <Link
                to={href}
                className="inline-flex items-center gap-1 text-primary underline-offset-3 hover:underline"
              >
                {sourceLabel(item)}
                <ExternalLink className="size-3" />
              </Link>
            ) : (
              <span className="text-muted-foreground">{sourceLabel(item)}</span>
            )}
          </Meta>
          <Meta label="Recall">
            {item.useCount === 0 ? "Not used yet" : `${item.useCount} times`}
          </Meta>
          <Meta label="Last used">
            {item.lastUsedAt ? formatDate(item.lastUsedAt) : "Never"}
          </Meta>
          <Meta label="Scope">Global</Meta>
          <Meta label="Importance">{IMPORTANCE_LABELS[item.importance]}</Meta>
          <Meta label="Added">{formatDate(item.createdAt)}</Meta>
          <Meta label="Updated">{formatDateAsAgo(item.updatedAt)}</Meta>
          {item.expiresAt ? (
            <Meta label="Expires">{formatDate(item.expiresAt)}</Meta>
          ) : null}
          {item.tags.length > 0 ? (
            <Meta label="Tags">
              <span className="flex flex-wrap justify-end gap-1">
                {item.tags.map((tag) => (
                  <Badge key={tag} className="bg-muted text-muted-foreground">
                    {tag}
                  </Badge>
                ))}
              </span>
            </Meta>
          ) : null}
        </dl>
      </div>

      <div className="border-t border-border/50 px-3 py-2">
        <h3 className="text-xs font-medium">Prompt preview</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          The line Art sees when this memory is in context.
        </p>
        <pre className="mt-2 overflow-x-auto rounded-lg bg-muted p-2 font-mono text-xs whitespace-pre-wrap">
          {promptPreview(item)}
        </pre>
      </div>

      {related.length > 0 ? (
        <div className="border-t border-border/50 px-3 py-2">
          <h3 className="text-xs font-medium">Related</h3>
          <ul className="mt-1.5 flex flex-col gap-0.5">
            {related.map((entry) => (
              <li key={entry.id}>
                <button
                  type="button"
                  onClick={() => onSelectRelated(entry)}
                  className="flex w-full items-start gap-1.5 rounded-md px-1.5 py-1 text-left text-xs outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  <span className="shrink-0 text-muted-foreground">
                    {KIND_LABELS[entry.kind]}
                  </span>
                  <span className="min-w-0">{entry.statement}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex items-center gap-1.5 border-t border-border/50 px-3 py-2">
        <Button type="button" size="xs" variant="ghost" onClick={onPin}>
          {item.pinned ? <PinOff /> : <Pin />}
          {item.pinned ? "Unpin" : "Pin"}
        </Button>
        <Button type="button" size="xs" variant="ghost" onClick={onEdit}>
          <Pencil />
          Edit
        </Button>
        <Button
          type="button"
          size="xs"
          variant="ghost"
          className="ml-auto text-destructive hover:text-destructive"
          onClick={onForget}
        >
          <Trash2 />
          Forget
        </Button>
      </div>
    </aside>
  );
};

export const MemoryInspectorEmpty = () => (
  <div className="rounded-xl border border-dashed border-border/50 px-4 py-8 text-center">
    <p className="text-sm text-muted-foreground">
      Select a memory to see where it came from, how it is used, and the exact
      line Art sees.
    </p>
  </div>
);
