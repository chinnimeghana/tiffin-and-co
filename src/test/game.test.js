import { describe, expect, it, vi } from "vitest";
import {
  GAME_DURATION_SECONDS,
  fallSpeedFor,
  pickItemType,
  scoreFor,
  spawnIntervalFor,
  titleFor,
} from "@/lib/game";

describe("Catch the Coins helpers", () => {
  it("scores match the spec: coin +10, fresh snack +20, spoiled food -15", () => {
    expect(scoreFor("coin")).toBe(10);
    expect(scoreFor("snack")).toBe(20);
    expect(scoreFor("spoiled")).toBe(-15);
  });

  it("the round lasts 30 seconds", () => {
    expect(GAME_DURATION_SECONDS).toBe(30);
  });

  it("picks item types using the configured weights", () => {
    expect(pickItemType(() => 0)).toBe("coin");
    expect(pickItemType(() => 0.6)).toBe("snack");
    expect(pickItemType(() => 0.85)).toBe("spoiled");
    // rolls past the end still land on a valid type
    expect(pickItemType(() => 0.999)).toBe("spoiled");
    // a roll past the total weight still lands on a valid type
    expect(pickItemType(() => 1.2)).toBe("coin");
  });

  it("falls faster and spawns more often as the round progresses", () => {
    expect(fallSpeedFor(0)).toBeLessThan(fallSpeedFor(30000));
    expect(spawnIntervalFor(0)).toBeGreaterThan(spawnIntervalFor(30000));
  });

  it("awards fun titles by score", () => {
    expect(titleFor(350)).toBe("Tiffin Master");
    expect(titleFor(200)).toBe("Foodie Champion");
    expect(titleFor(100)).toBe("Snack Catcher");
    expect(titleFor(0)).toBe("Keep Practising");
  });
});
