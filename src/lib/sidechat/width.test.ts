import { describe, expect, test } from "bun:test";
import {
  SIDECHAT_DOCK_DEFAULT_WIDTH,
  SIDECHAT_DOCK_MAX_WIDTH,
  SIDECHAT_DOCK_MIN_WIDTH,
  clampSideChatWidth,
  sideChatMaxWidth,
} from "./width";

describe("side chat dock width", () => {
  test("defaults, clamps persisted widths to the static bounds", () => {
    expect(SIDECHAT_DOCK_DEFAULT_WIDTH).toBe(308);
    expect(SIDECHAT_DOCK_MIN_WIDTH).toBe(260);
    expect(SIDECHAT_DOCK_MAX_WIDTH).toBe(560);
    expect(clampSideChatWidth(308)).toBe(308);
    expect(clampSideChatWidth(100)).toBe(260);
    expect(clampSideChatWidth(900)).toBe(560);
    expect(clampSideChatWidth(Number.NaN)).toBe(308);
  });

  test("caps at half the window when a viewport width is known", () => {
    expect(sideChatMaxWidth(1440)).toBe(560);
    expect(sideChatMaxWidth(1000)).toBe(500);
    expect(clampSideChatWidth(560, 1000)).toBe(500);
    expect(clampSideChatWidth(420, 1000)).toBe(420);
    expect(clampSideChatWidth(308, 1440)).toBe(308);
    // A very narrow window lets the half-window cap win over the 260 min.
    expect(clampSideChatWidth(308, 400)).toBe(200);
  });
});
