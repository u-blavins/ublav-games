import { describe, expect, it, vi } from "vitest";
import {
  BOOST_VY,
  BREAKABLE_UNLOCK_M,
  createPlatform,
  createWorld,
  EMPTY_ELF_JUMP_SCORES,
  JUMP_VY,
  loadElfJumpScores,
  MOVING_UNLOCK_M,
  PIXELS_PER_METER,
  recordRunScore,
  resetElfJumpScores,
  saveElfJumpScores,
  stepWorld,
  WORLD_W,
} from "./engine";
import { STORAGE_KEYS } from "../../shared/storage";
import type { InputState } from "./types";

const fixedRng = () => 0.5;
const idleInput: InputState = { left: false, right: false, pointerDir: 0 };

describe("elf-jump engine", () => {
  it("bounces off a static candy-cane platform while falling", () => {
    const world = createWorld(420, 700, fixedRng);
    const plat = world.platforms[0];
    world.elf.x = plat.x + plat.w / 2;
    world.elf.y = plat.y - 20;
    world.elf.vy = 220;

    const events = stepWorld(world, 1 / 60, idleInput, fixedRng);
    expect(events).toContain("bounce");
    expect(world.elf.vy).toBe(JUMP_VY);
    expect(world.runJumps).toBe(1);
    expect(world.elf.squash).toBe(1);
  });

  it("enforces moving (80m) and breakable (180m) candy-cane unlock thresholds", () => {
    const startY = 610;
    // Below 80m: even with rng() = 0, should remain static
    const belowMovingY = startY - (MOVING_UNLOCK_M - 1) * PIXELS_PER_METER;
    const p1 = createPlatform(belowMovingY, startY, null, "static", () => 0);
    expect(p1.type).toBe("static");

    // At 80m with rng() = 0: moving is unlocked (breakChance is 0, moveChance > 0)
    const atMovingY = startY - MOVING_UNLOCK_M * PIXELS_PER_METER;
    const p2 = createPlatform(atMovingY, startY, null, "static", () => 0);
    expect(p2.type).toBe("moving");
    expect(p2.vx).not.toBe(0);

    // At 180m with rng() = 0 and prevType != "breakable": breakable is unlocked
    const atBreakableY = startY - BREAKABLE_UNLOCK_M * PIXELS_PER_METER;
    const p3 = createPlatform(atBreakableY, startY, null, "static", () => 0);
    expect(p3.type).toBe("breakable");

    // Never spawn two breakable canes in a row
    const p4 = createPlatform(atBreakableY, startY, null, "breakable", () => 0);
    expect(p4.type).not.toBe("breakable");
  });

  it("snaps breakable candy canes after 1 bounce and ignores them afterward", () => {
    const world = createWorld(420, 700, fixedRng);
    const breakPlat = createPlatform(world.startY - 100, world.startY, "breakable", "static", fixedRng);
    world.platforms = [breakPlat];
    world.elf.x = breakPlat.x + breakPlat.w / 2;
    world.elf.y = breakPlat.y - 20;
    world.elf.vy = 200;

    const events1 = stepWorld(world, 1 / 60, idleInput, fixedRng);
    expect(events1).toContain("snap");
    expect(breakPlat.broken).toBe(true);
    expect(world.brokenHalves).toHaveLength(2);
    expect(world.elf.vy).toBe(JUMP_VY);

    // Second fall through the same broken platform does not bounce
    world.elf.x = breakPlat.x + breakPlat.w / 2;
    world.elf.y = breakPlat.y - 20;
    world.elf.vy = 200;
    const events2 = stepWorld(world, 1 / 60, idleInput, fixedRng);
    expect(events2).not.toContain("bounce");
    expect(events2).not.toContain("snap");
    expect(world.elf.vy).toBeGreaterThan(200);
  });

  it("launches higher with BOOST_VY when landing on a golden star spring", () => {
    const world = createWorld(420, 700, fixedRng);
    const springPlat = world.platforms[0];
    springPlat.hasSpring = true;
    world.elf.x = springPlat.x + springPlat.w / 2;
    world.elf.y = springPlat.y - 20;
    world.elf.vy = 220;

    const events = stepWorld(world, 1 / 60, idleInput, fixedRng);
    expect(events).toContain("boost");
    expect(world.elf.vy).toBe(BOOST_VY);
    expect(springPlat.springPop).toBe(1);
    expect(world.popups.some((p) => p.text.includes("SUPER BOUNCE"))).toBe(true);
  });

  it("wraps elf horizontally across screen edges", () => {
    const world = createWorld(420, 700, fixedRng);
    world.elf.x = -17;
    world.elf.vx = -100;
    stepWorld(world, 1 / 60, { left: true, right: false, pointerDir: 0 }, fixedRng);
    expect(world.elf.x).toBe(WORLD_W + 16);

    world.elf.x = WORLD_W + 17;
    world.elf.vx = 100;
    stepWorld(world, 1 / 60, { left: false, right: true, pointerDir: 0 }, fixedRng);
    expect(world.elf.x).toBe(-16);
  });

  it("triggers game over when elf falls below the screen", () => {
    const world = createWorld(420, 700, fixedRng);
    world.elf.y = world.cameraY + world.viewH + 45;
    world.elf.vy = 300;

    const events = stepWorld(world, 1 / 60, idleInput, fixedRng);
    expect(events).toContain("fall");
    expect(world.state).toBe("DEAD");
  });

  it("records, sorts top 5, and persists scores under elf_jump_scores_v1", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
      },
    });

    try {
      expect(STORAGE_KEYS.elfJump).toBe("elf_jump_scores_v1");

      let scores = EMPTY_ELF_JUMP_SCORES;
      for (const s of [40, 120, 85, 210, 15, 95]) {
        scores = recordRunScore(scores, s, 5, "Dec 19");
      }

      expect(scores.best).toBe(210);
      expect(scores.totalJumps).toBe(30);
      expect(scores.top).toHaveLength(5);
      expect(scores.top.map((e) => e.score)).toEqual([210, 120, 95, 85, 40]);

      saveElfJumpScores(scores);
      const loaded = loadElfJumpScores();
      expect(loaded).toEqual(scores);

      const reset = resetElfJumpScores();
      expect(reset).toEqual({ best: 0, totalJumps: 0, top: [] });
      expect(loadElfJumpScores()).toEqual({ best: 0, totalJumps: 0, top: [] });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
