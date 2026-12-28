import { useState, type FC } from "react";
import { surfaceTitle } from "./presentation";
import type { ResolvedTool } from "./registry";
import { CardBody, CardHeader, CardShell } from "./shared";

/**
 * A tool result rendered as a card in the prose flow: the shared card frame
 * (icon, title, summary) over the renderer's detail body. A card is a row
 * until the reader opens it — a news list, an image or a sheet costs one line
 * in the transcript until asked for.
 */
export const ToolCard: FC<{ resolved: ResolvedTool }> = ({ resolved }) => {
  const { entry, block, input, output } = resolved;
  const Detail = entry.Detail;
  const Summary = entry.Summary;
  const Icon = entry.icon;

  const [open, setOpen] = useState(false);

  const body = Detail ? (
    <Detail block={block} input={input} output={output} />
  ) : null;

  return (
    <CardShell className="bg-transparent">
      <CardHeader
        icon={<Icon className="size-3.5 shrink-0 text-content-secondary" />}
        title={surfaceTitle(block, entry)}
        meta={Summary ? <Summary block={block} input={input} output={output} /> : null}
        open={body ? open : undefined}
        onToggle={body ? () => setOpen((value) => !value) : undefined}
      />
      {body && open ? <CardBody>{body}</CardBody> : null}
    </CardShell>
  );
};
