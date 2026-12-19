import { describe, expect, it } from "vitest";
import { EMPTY_REINDEER_DASH_SCORES } from "../../shared/storage";
import {
  CENTER_COL,
  COLS,
  createReindeerWorld,
  recordReindeerRun,
  stepReindeerWorld,
  tryMovePlayer,
} from "./engine";

const fixedRng = () => 0.5;

describe("reindeer-dash engine", () => {
  it("hops forward, increments score on landing, and blocks obstacles/edges", () => {
    const world = createReindeerWorld(800, 600, fixedRng);
    expect(world.phase).toBe("READY");

    const moved = tryMovePlayer(world, "up", fixedRng);
    expect(moved).toBe(true);
    expect(world.phase).toBe("PLAYING");
    expect(world.player.hopT).toBe(0);

    for (let i = 0; i < 15; i++) {
      stepReindeerWorld(world, 1 / 60, fixedRng);
    }
    expect(world.player.hopT).toBe(1);
    expect(world.player.row).toBe(1);
    expect(world.score).toBe(1);

    // Block obstacle on row 2
    world.lanes.set(2, { row: 2, type: "snow", obstacles: new Set([CENTER_COL]), bellCol: null });
    expect(tryMovePlayer(world, "up", fixedRng)).toBe(false);

    // Block left/right out of bounds
    world.player.col = 0;
    expect(tryMovePlayer(world, "left", fixedRng)).toBe(false);
    world.player.col = COLS - 1;
    expect(tryMovePlayer(world, "right", fixedRng)).toBe(false);
  });

  it("collects golden bells and emits bell event", () => {
    const world = createReindeerWorld(800, 600, fixedRng);
    world.phase = "PLAYING";
    world.player.row = 1;
    world.player.col = CENTER_COL;
    world.lanes.set(1, { row: 1, type: "snow", obstacles: new Set(), bellCol: CENTER_COL });

    const { events } = stepReindeerWorld(world, 1 / 60, fixedRng);
    expect(events).toContain("bell");
    expect(world.runBells).toBe(1);
  });

  it("triggers death when hit by a road vehicle", () => {
    const world = createReindeerWorld(800, 600, fixedRng);
    world.phase = "PLAYING";
    world.player.row = 2;
    world.player.col = CENTER_COL;
    world.lanes.set(2, {
      row: 2,
      type: "road",
      dir: 1,
      speed: 0,
      vehicles: [{ x: CENTER_COL, len: 1.35, style: "sleigh" }],
      bellCol: null,
    });

    const { events, death } = stepReindeerWorld(world, 1 / 60, fixedRng);
    expect(world.phase).toBe("DEAD");
    expect(events).toContain("crash");
    expect(death?.reason).toBe("🛷 HIT BY A SLEIGH!");
  });

  it("rides river logs when aligned and drowns when off-log", () => {
    const world = createReindeerWorld(800, 600, fixedRng);
    world.phase = "PLAYING";
    world.player.row = 3;
    world.player.col = CENTER_COL;
    world.lanes.set(3, {
      row: 3,
      type: "river",
      dir: 1,
      speed: 2,
      floes: [{ x: CENTER_COL - 0.5, len: 2.4 }],
      bellCol: null,
    });

    const onLog = stepReindeerWorld(world, 0.1, fixedRng);
    expect(world.phase).toBe("PLAYING");
    expect(onLog.death).toBeUndefined();
    expect(world.player.col).toBeGreaterThan(CENTER_COL);

    // Move off floe -> drown
    world.lanes.set(3, {
      row: 3,
      type: "river",
      dir: 1,
      speed: 0,
      floes: [{ x: 0, len: 1.5 }],
      bellCol: null,
    });
    const offLog = stepReindeerWorld(world, 1 / 60, fixedRng);
    expect(world.phase).toBe("DEAD");
    expect(offLog.events).toContain("splash");
    expect(offLog.death?.reason).toBe("🧊 FELL IN THE ICY RIVER!");
  });

  it("triggers death when hit by the Polar Express", () => {
    const world = createReindeerWorld(800, 600, fixedRng);
    world.phase = "PLAYING";
    world.player.row = 4;
    world.player.col = CENTER_COL;
    world.lanes.set(4, {
      row: 4,
      type: "rail",
      dir: 1,
      interval: 5,
      timer: 0,
      warning: true,
      trainX: 2,
      trainActive: true,
      bellCol: null,
    });

    const { events, death } = stepReindeerWorld(world, 1 / 60, fixedRng);
    expect(world.phase).toBe("DEAD");
    expect(events).toContain("crash");
    expect(death?.reason).toBe("🚂 HIT BY THE POLAR EXPRESS!");
  });

  it("records best score, accumulates totalBells, and caps top 5 runs", () => {
    let scores = EMPTY_REINDEER_DASH_SCORES;
    for (const s of [10, 30, 20, 50, 40, 25]) {
      scores = recordReindeerRun(scores, s, 2, "Dec 19");
    }
    expect(scores.best).toBe(50);
    expect(scores.totalBells).toBe(12);
    expect(scores.top.map((r) => r.score)).toEqual([50, 40, 30, 25, 20]);
  });
});
