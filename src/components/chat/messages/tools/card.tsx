import { useState, type FC } from "react";
import { surfaceTitle } from "./presentation";
import type { ResolvedTool } from "./registry";
import { CardBody, CardHeader, CardShell } from "./shared";

/**
 * A tool result rendered as a card in the prose flow: the shared card frame
 * (icon, title, summary) over the renderer's detail body. A card declared
 * `collapsed` keeps its body closed until the reader opens it, so a result
 * whose detail is bulkier than its answer costs one row until asked for.
 */
export const ToolCard: FC<{ resolved: ResolvedTool }> = ({ resolved }) => {
  const { entry, block, input, output } = resolved;
  const Detail = entry.Detail;
  const Summary = entry.Summary;
  const Icon = entry.icon;

  const [open, setOpen] = useState(!entry.collapsed);
  const collapsible = Boolean(entry.collapsed && Detail);

  const body = Detail ? (
    <Detail block={block} input={input} output={output} />
  ) : null;

  return (
    <CardShell>
      <CardHeader
        icon={<Icon className="size-3.5 shrink-0 text-muted-foreground" />}
        title={surfaceTitle(block, entry)}
        meta={Summary ? <Summary block={block} input={input} output={output} /> : null}
        open={collapsible ? open : undefined}
        onToggle={collapsible ? () => setOpen((value) => !value) : undefined}
      />
      {body && (!collapsible || open) ? <CardBody>{body}</CardBody> : null}
    </CardShell>
  );
};
