import type { FC } from "react";
import type { ToolCallBlock } from "@/lib/store/session/types";
import type { ExaSearchOutput } from "@/lib/ai/tools/exa";
import { cn } from "@/lib/utils";
import {
  DateStamp,
  DetailGate,
  EmptyNote,
  ListRow,
  MetaLine,
  RowList,
  hostnameOf,
} from "../../shared";
import { formatResultDate, type WebResult } from "./helpers";

const headlineClasses =
  "line-clamp-2 text-sm font-medium leading-snug text-foreground/90 outline-none";

const Headline: FC<{ href: string | null; title: string }> = ({
  href,
  title,
}) => {
  if (!href) {
    return (
      <span title={title} className={headlineClasses}>
        {title}
      </span>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      title={title}
      className={cn(
        headlineClasses,
        "hover:text-primary hover:underline focus-visible:underline",
      )}
    >
      {title}
    </a>
  );
};

export const ResultItem: FC<{ result: WebResult }> = ({ result }) => {
  const title = result.title ?? result.url ?? "Untitled";
  const source = result.url ? hostnameOf(result.url) : null;
  const date = formatResultDate(result.publishedDate);

  return (
    <ListRow>
      <div className="flex min-w-0 items-baseline justify-between gap-3">
        <div className="min-w-0">
          <MetaLine items={[source, result.author]} />
        </div>
        <DateStamp value={date} />
      </div>

      <Headline href={result.url} title={title} />

      {result.text ? (
        <p className="line-clamp-2 text-2xs leading-snug text-muted-foreground/70">
          {result.text}
        </p>
      ) : null}
    </ListRow>
  );
};

export const ResultsDetail: FC<{
  block: ToolCallBlock;
  output: ExaSearchOutput | null;
  emptyLabel: string;
  executingLabel?: string;
}> = ({ block, output, emptyLabel, executingLabel = "Searching…" }) => {
  const results = output?.results ?? [];

  return (
    <DetailGate block={block} executingLabel={executingLabel}>
      {results.length === 0 ? (
        <EmptyNote>{emptyLabel}</EmptyNote>
      ) : (
        <RowList maxHeightClass="max-h-72">
          {results.map((result, index) => (
            <ResultItem key={index} result={result} />
          ))}
        </RowList>
      )}
    </DetailGate>
  );
};
