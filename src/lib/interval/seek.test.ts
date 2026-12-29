import { describe, expect, test } from "bun:test";
import {
  clampSeekTime,
  formatPlaybackTime,
  hasSeekableDuration,
  seekTargetForKey,
  seekTargetFromFraction,
  skipSeekTarget,
} from "./seek";

describe("seek clamping", () => {
  test("clamps targets into the track duration", () => {
    expect(clampSeekTime(-12, 180)).toBe(0);
    expect(clampSeekTime(42.5, 180)).toBe(42.5);
    expect(clampSeekTime(999, 180)).toBe(180);
  });

  test("unknown or invalid durations are a safe no-op", () => {
    expect(hasSeekableDuration(0)).toBe(false);
    expect(hasSeekableDuration(Number.NaN)).toBe(false);
    expect(hasSeekableDuration(Infinity)).toBe(false);
    expect(clampSeekTime(10, 0)).toBeNull();
    expect(clampSeekTime(10, Number.NaN)).toBeNull();
    expect(clampSeekTime(Number.NaN, 100)).toBeNull();
    expect(skipSeekTarget(10, 0, 10)).toBeNull();
  });

  test("fractions map onto the track and clamp outside the bar", () => {
    expect(seekTargetFromFraction(0.5, 200)).toBe(100);
    expect(seekTargetFromFraction(-1, 200)).toBe(0);
    expect(seekTargetFromFraction(2, 200)).toBe(200);
    expect(seekTargetFromFraction(0.5, 0)).toBeNull();
  });
});

describe("seek stepping", () => {
  test("skip targets preserve bounds", () => {
    expect(skipSeekTarget(30, 100, -10)).toBe(20);
    expect(skipSeekTarget(95, 100, 10)).toBe(100);
    expect(skipSeekTarget(3, 100, -10)).toBe(0);
  });

  test("arrow keys move by 5s or 10s with shift, Home/End jump", () => {
    expect(seekTargetForKey("ArrowLeft", 30, 100)).toBe(25);
    expect(seekTargetForKey("ArrowRight", 30, 100)).toBe(35);
    expect(seekTargetForKey("ArrowLeft", 30, 100, true)).toBe(20);
    expect(seekTargetForKey("ArrowRight", 30, 100, true)).toBe(40);
    expect(seekTargetForKey("ArrowRight", 98, 100, true)).toBe(100);
    expect(seekTargetForKey("Home", 50, 100)).toBe(0);
    expect(seekTargetForKey("End", 50, 100)).toBe(100);
    expect(seekTargetForKey("ArrowRight", 50, 0)).toBeNull();
    expect(seekTargetForKey("Enter", 50, 100)).toBeNull();
  });
});

describe("playback time formatting", () => {
  test("formats finite seconds and falls back safely", () => {
    expect(formatPlaybackTime(0)).toBe("0:00");
    expect(formatPlaybackTime(65.9)).toBe("1:05");
    expect(formatPlaybackTime(3661)).toBe("61:01");
    expect(formatPlaybackTime(Number.NaN)).toBe("0:00");
    expect(formatPlaybackTime(-5)).toBe("0:00");
  });
});
