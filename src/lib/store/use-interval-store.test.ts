import { beforeEach, describe, expect, test } from "bun:test";
import { useIntervalStore } from "./use-interval-store";

const reset = (overrides: Partial<ReturnType<typeof useIntervalStore.getState>> = {}) => {
  useIntervalStore.setState({
    currentIndex: 0,
    playlist: ["https://youtu.be/8ugK6BCZzyY"],
    playing: true,
    error: null,
    playedSeconds: 12,
    duration: 200,
    seekRequest: null,
    ...overrides,
  });
};

describe("interval store seek requests", () => {
  beforeEach(() => reset());

  test("clamps the target, updates progress, and preserves play state", () => {
    useIntervalStore.getState().requestSeek(999);

    expect(useIntervalStore.getState().playedSeconds).toBe(200);
    expect(useIntervalStore.getState().seekRequest).toEqual({
      seconds: 200,
      nonce: 1,
    });
    expect(useIntervalStore.getState().playing).toBe(true);

    useIntervalStore.setState({ playing: false });
    useIntervalStore.getState().requestSeek(-50);

    expect(useIntervalStore.getState().playedSeconds).toBe(0);
    expect(useIntervalStore.getState().seekRequest).toEqual({
      seconds: 0,
      nonce: 2,
    });
    expect(useIntervalStore.getState().playing).toBe(false);
  });

  test("is a safe no-op with no track or unknown duration", () => {
    reset({ currentIndex: -1 });
    useIntervalStore.getState().requestSeek(30);
    expect(useIntervalStore.getState().seekRequest).toBeNull();
    expect(useIntervalStore.getState().playedSeconds).toBe(12);

    reset({ duration: 0 });
    useIntervalStore.getState().requestSeek(30);
    expect(useIntervalStore.getState().seekRequest).toBeNull();
    expect(useIntervalStore.getState().playedSeconds).toBe(12);

    reset();
    useIntervalStore.getState().requestSeek(Number.NaN);
    expect(useIntervalStore.getState().seekRequest).toBeNull();
    expect(useIntervalStore.getState().playedSeconds).toBe(12);
  });

  test("track changes clear the pending seek request and duration", () => {
    useIntervalStore.getState().requestSeek(50);
    expect(useIntervalStore.getState().seekRequest?.seconds).toBe(50);

    useIntervalStore.setState({
      playlist: ["https://youtu.be/8ugK6BCZzyY", "https://youtu.be/abcdefghijk"],
    });
    useIntervalStore.getState().playNext();

    expect(useIntervalStore.getState().currentIndex).toBe(1);
    expect(useIntervalStore.getState().playedSeconds).toBe(0);
    expect(useIntervalStore.getState().duration).toBe(0);
    expect(useIntervalStore.getState().seekRequest).toBeNull();
  });
});
