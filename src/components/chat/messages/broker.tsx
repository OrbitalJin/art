import { memo } from "react";
import { UserMessage } from "./user";
import { AssistantMessage } from "./assistant";
import { AbortedMessage } from "./aborted";
import { ErrorMessage } from "./error";
import { statusOf, type ChatUIMessage } from "@/lib/ai/chat/message-adapter";

export const MessageBroker = memo((props: ChatUIMessage) => {
  const status = statusOf(props);
  const aborted = props.role === "assistant" && status === "aborted";
  if (status === "error") return <ErrorMessage {...props} />;
  if (props.role === "user") return <UserMessage {...props} />;
  if (aborted) return <AbortedMessage {...props} />;
  if (props.role === "assistant") return <AssistantMessage {...props} />;
  return null;
});
