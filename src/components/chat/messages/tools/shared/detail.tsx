import { type FC, type ReactNode } from "react";
import type { ToolCallBlock } from "@/lib/store/session/types";
import { blockErrorOf } from "./format";
import { EmptyNote, ErrorNote } from "./notes";

/* Detail */

export const DetailGate: FC<{
  block: ToolCallBlock;
  executingLabel?: string;
  children: ReactNode;
}> = ({ block, executingLabel = "Loading…", children }) => {
  const error = blockErrorOf(block);
  if (error) return <ErrorNote>{error}</ErrorNote>;

  if (block.state === "executing") {
    return <EmptyNote>{executingLabel}</EmptyNote>;
  }

  return <>{children}</>;
};

export const DetailTitle: FC<{ title: string; children?: ReactNode }> = ({
  title,
  children,
}) => (
  <div className="flex min-w-0 items-center gap-2">
    <span
      className="min-w-0 truncate text-[12px] font-medium text-foreground/90"
      title={title}
    >
      {title}
    </span>
    {children}
  </div>
);
