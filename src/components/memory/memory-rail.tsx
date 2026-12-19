import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { RailSection } from "@/components/rail/section";
import { formatDate, formatDateAsAgo } from "@/lib/utils";
import { sourceHref, sourceLabel } from "@/lib/memory/query";
import { promptPreview } from "@/lib/memory/retrieval";
import type { Shard } from "@/lib/memory/types";
import { IMPORTANCE_LABELS, KIND_LABELS, STATUS_LABELS } from "./labels";

interface Props {
  item: Shard | null;
  related: Shard[];
  onSelectRelated: (item: Shard) => void;
  onPin: () => void;
  onEdit: () => void;
  onForget: () => void;
}

const META_ROW = "flex items-start justify-between gap-3 py-1";
const META_LABEL = "shrink-0 text-2xs text-muted-foreground/60";
const META_VALUE = "min-w-0 text-right text-2xs text-foreground/75";

const Meta: React.FC<{ label: string; children: ReactNode }> = ({
  label,
  children,
}) => (
  <div className={META_ROW}>
    <dt className={META_LABEL}>{label}</dt>
    <dd className={META_VALUE}>{children}</dd>
  </div>
);

const Hero: React.FC<{
  item: Shard;
  onPin: () => void;
  onEdit: () => void;
  onForget: () => void;
}> = ({ item, onPin, onEdit, onForget }) => (
  <div className="border-b border-border/60 px-2.5 py-2">
    <div className="flex flex-wrap items-center gap-1">
      <span className="rounded-[4px] bg-foreground/[0.06] px-1.5 py-0.5 text-3xs text-foreground/70">
        {KIND_LABELS[item.kind]}
      </span>
      {item.pinned ? (
        <span className="rounded-[4px] bg-foreground/[0.06] px-1.5 py-0.5 text-3xs text-foreground/70">
          Pinned
        </span>
      ) : null}
      <span className="rounded-[4px] bg-foreground/[0.06] px-1.5 py-0.5 text-3xs text-foreground/70">
        {IMPORTANCE_LABELS[item.importance]}
      </span>
      {item.status !== "active" ? (
        <span className="rounded-[4px] bg-amber-500/10 px-1.5 py-0.5 text-3xs text-amber-700 dark:text-amber-300">
          {STATUS_LABELS[item.status]}
        </span>
      ) : null}
    </div>
    <h3 className="mt-1.5 text-sm leading-snug font-medium">
      {item.statement}
    </h3>
    {item.detail ? (
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground/75">
        {item.detail}
      </p>
    ) : null}
    <div className="mt-2 flex items-center gap-1">
      <button
        type="button"
        onClick={onPin}
        className="rounded-md px-1.5 py-0.5 text-2xs text-muted-foreground/70 outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        {item.pinned ? "Unpin" : "Pin"}
      </button>
      <button
        type="button"
        onClick={onEdit}
        className="rounded-md px-1.5 py-0.5 text-2xs text-muted-foreground/70 outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        Edit
      </button>
      <button
        type="button"
        onClick={onForget}
        className="ml-auto rounded-md px-1.5 py-0.5 text-2xs text-muted-foreground/60 outline-none transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        Forget
      </button>
    </div>
  </div>
);

const Details: React.FC<{ item: Shard }> = ({ item }) => {
  const href = sourceHref(item);
  return (
    <dl className="divide-y divide-border/40">
      <Meta label="Source">
        {href ? (
          <Link
            to={href}
            className="text-primary underline-offset-3 hover:underline"
          >
            {sourceLabel(item)}
          </Link>
        ) : (
          <span className="text-muted-foreground/70">{sourceLabel(item)}</span>
        )}
      </Meta>
      <Meta label="Recall">
        {item.useCount === 0 ? "Not used yet" : `${item.useCount} times`}
      </Meta>
      <Meta label="Last used">
        {item.lastUsedAt ? formatDate(item.lastUsedAt) : "Never"}
      </Meta>
      <Meta label="Added">{formatDate(item.createdAt)}</Meta>
      <Meta label="Updated">{formatDateAsAgo(item.updatedAt)}</Meta>
      {item.expiresAt ? (
        <Meta label="Expires">{formatDate(item.expiresAt)}</Meta>
      ) : null}
      {item.tags.length > 0 ? (
        <Meta label="Tags">
          <span className="flex flex-wrap justify-end gap-1">
            {item.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-[4px] bg-foreground/[0.06] px-1 py-0.5 text-3xs text-foreground/60"
              >
                {tag}
              </span>
            ))}
          </span>
        </Meta>
      ) : null}
    </dl>
  );
};

const Prompt: React.FC<{ item: Shard }> = ({ item }) => (
  <div>
    <p className="mb-1.5 text-2xs leading-relaxed text-muted-foreground/60">
      The line Art sees when this memory is in context.
    </p>
    <pre className="overflow-x-auto rounded-md bg-foreground/[0.04] p-2 font-mono text-3xs leading-relaxed whitespace-pre-wrap text-foreground/70">
      {promptPreview(item)}
    </pre>
  </div>
);

const Related: React.FC<{
  related: Shard[];
  onSelect: (item: Shard) => void;
}> = ({ related, onSelect }) => (
  <div className="flex flex-col gap-0.5">
    {related.length === 0 ? (
      <p className="py-1 text-2xs text-muted-foreground/60">
        No related memories yet.
      </p>
    ) : (
      related.map((entry) => (
        <button
          key={entry.id}
          type="button"
          onClick={() => onSelect(entry)}
          className="flex min-w-0 flex-col rounded-md px-1.5 py-1 text-left outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <span className="truncate text-2xs text-foreground/80">
            {entry.statement}
          </span>
          <span className="text-3xs text-muted-foreground/50">
            {KIND_LABELS[entry.kind]}
          </span>
        </button>
      ))
    )}
  </div>
);

const Empty: React.FC = () => (
  <p className="px-3 py-5 text-xs leading-relaxed text-muted-foreground/65">
    Select a memory to see where it came from, how it is used, and the exact
    line Art sees.
  </p>
);

const sectionBody = (
  id: string,
  item: Shard,
  related: Shard[],
  onSelectRelated: (item: Shard) => void,
): ReactNode => {
  switch (id) {
    case "details":
      return <Details item={item} />;
    case "prompt":
      return <Prompt item={item} />;
    case "related":
      return <Related related={related} onSelect={onSelectRelated} />;
    default:
      return null;
  }
};

export const MemoryRailPeek: React.FC<
  Props & { section: string | null }
> = ({ item, related, onSelectRelated, section, ...actions }) => {
  if (!item) return <Empty />;
  return (
    <div className="flex flex-col">
      <Hero item={item} {...actions} />
      <div className="px-2.5 py-1.5">
        {sectionBody(section ?? "details", item, related, onSelectRelated)}
      </div>
    </div>
  );
};

export const MemoryRailStack: React.FC<Props> = ({
  item,
  related,
  onSelectRelated,
  ...actions
}) => {
  if (!item) return <Empty />;
  return (
    <div>
      <Hero item={item} {...actions} />
      <RailSection label="Details">
        <Details item={item} />
      </RailSection>
      <RailSection label="Prompt preview">
        <Prompt item={item} />
      </RailSection>
      <RailSection label="Related" count={related.length}>
        <Related related={related} onSelect={onSelectRelated} />
      </RailSection>
    </div>
  );
};
