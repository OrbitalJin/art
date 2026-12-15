import { beforeEach, describe, expect, test } from "bun:test";
import {
  useApprovalStore,
  type ApprovalRequest,
} from "./use-approval-store";

const request = (
  sessionId: string,
  toolCallId: string,
  approvalId = `a-${toolCallId}`,
): ApprovalRequest => ({
  sessionId,
  toolCallId,
  approvalId,
  toolName: "write_file",
  input: { path: "a.txt" },
});

const reset = () => useApprovalStore.setState({ pending: {} });
const pending = () => useApprovalStore.getState().pending;

describe("approval mirror", () => {
  beforeEach(reset);

  test("sync registers a request and keeps its first requestedAt", () => {
    useApprovalStore.getState().sync("s1", [request("s1", "t1")]);
    const first = pending().t1;
    expect(first).toMatchObject({
      sessionId: "s1",
      approvalId: "a-t1",
      toolName: "write_file",
      status: "pending",
    });

    useApprovalStore.getState().sync("s1", [request("s1", "t1")]);
    expect(pending().t1.requestedAt).toBe(first.requestedAt);
  });

  test("syncing one session leaves another alone", () => {
    useApprovalStore.getState().sync("s1", [request("s1", "t1")]);
    useApprovalStore.getState().sync("s2", [request("s2", "t2")]);
    useApprovalStore.getState().sync("s1", []);

    expect(pending().t1).toBeUndefined();
    expect(pending().t2).toBeDefined();
  });

  test("sync replaces the same session's unanswered requests", () => {
    useApprovalStore
      .getState()
      .sync("s1", [request("s1", "t1"), request("s1", "t2")]);
    useApprovalStore.getState().sync("s1", [request("s1", "t2")]);

    expect(Object.keys(pending())).toEqual(["t2"]);
  });

  test("clear removes one session or everything", () => {
    useApprovalStore.getState().sync("s1", [request("s1", "t1")]);
    useApprovalStore.getState().sync("s2", [request("s2", "t2")]);
    useApprovalStore.getState().clear("s1");
    expect(Object.keys(pending())).toEqual(["t2"]);

    useApprovalStore.getState().clear();
    expect(pending()).toEqual({});
  });
});
