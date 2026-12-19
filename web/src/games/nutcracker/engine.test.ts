import { describe, expect, it } from "vitest";
import type { NutcrackerScores } from "./types";
import {
  advanceBestLevel,
  AMMO_PER_LEVEL,
  buildLevel,
  circleRectHit,
  createWorld,
  EMPTY_NUTCRACKER_SCORES,
  GROUND_Y,
  LAUNCH_POWER,
  MAX_PULL,
  recordRunEnd,
  releaseSlingshot,
  SLING_X,
  SLING_Y,
  standingCount,
  stepWorld,
  targetCountForLevel,
  updatePull,
} from "./engine";

const fixedRng = () => 0.5;

describe("nutcracker engine", () => {
  it("generates levels with expected nutcracker counts and materials", () => {
    expect(targetCountForLevel(1)).toBe(3);
    expect(targetCountForLevel(2)).toBe(5);
    expect(targetCountForLevel(3)).toBe(6);
    expect(targetCountForLevel(4)).toBe(7);
    expect(targetCountForLevel(12)).toBe(12);

    const world = createWorld(1, fixedRng);
    expect(world.level).toBe(1);
    expect(world.ammoLeft).toBe(AMMO_PER_LEVEL);
    expect(world.nutcrackers).toHaveLength(3);
    expect(world.blocks.every((b) => b.material === "wood")).toBe(true);

    buildLevel(world, 2);
    expect(world.nutcrackers).toHaveLength(5);
    expect(world.blocks.some((b) => b.material === "stone" && b.static)).toBe(true);

    buildLevel(world, 5);
    expect(world.nutcrackers).toHaveLength(8);
    expect(world.blocks.some((b) => b.material === "ice")).toBe(true);
  });

  it("clamps slingshot pull, ignores tiny pulls, and launches bauble", () => {
    const world = createWorld(1, fixedRng);

    // Pull shorter than 16px should cancel without spending ammo
    world.dragging = true;
    updatePull(world, SLING_X - 5, SLING_Y + 5);
    const shortEvents = releaseSlingshot(world);
    expect(shortEvents).toEqual([]);
    expect(world.ammoLeft).toBe(AMMO_PER_LEVEL);
    expect(world.phase).toBe("AIM");
    expect(world.activeBauble).toBeNull();

    // Pull beyond MAX_PULL should clamp to MAX_PULL
    world.dragging = true;
    updatePull(world, SLING_X - 300, SLING_Y + 40);
    const pullDist = Math.hypot(world.pullX - SLING_X, world.pullY - SLING_Y);
    expect(pullDist).toBeCloseTo(MAX_PULL, 4);

    const expectedVx = (SLING_X - world.pullX) * LAUNCH_POWER;
    const expectedVy = (SLING_Y - world.pullY) * LAUNCH_POWER;

    const launchEvents = releaseSlingshot(world);
    expect(launchEvents).toEqual(["launch"]);
    expect(world.phase).toBe("FLYING");
    expect(world.ammoLeft).toBe(AMMO_PER_LEVEL - 1);
    expect(world.activeBauble).not.toBeNull();
    expect(world.activeBauble!.vx).toBeCloseTo(expectedVx, 5);
    expect(world.activeBauble!.vy).toBeCloseTo(expectedVy, 5);
  });

  it("knocks nutcrackers on direct bauble collision and transitions to LEVEL_CLEAR when all fall", () => {
    const world = createWorld(1, fixedRng);
    const target = world.nutcrackers[0];

    // Knock down 2 of 3 manually, then hit the last one with a bauble
    world.nutcrackers[1].knocked = true;
    world.nutcrackers[2].knocked = true;
    expect(standingCount(world)).toBe(1);

    world.phase = "FLYING";
    world.ammoLeft = 2;
    world.activeBauble = {
      x: target.x - 10,
      y: target.y,
      vx: 450,
      vy: 0,
      rot: 0,
      spin: 5,
      style: { main: "#ef4444", hi: "#fca5a5", dark: "#991b1b" },
      trail: [],
      hitCount: 0,
    };

    const allEvents: string[] = [];
    for (let i = 0; i < 60; i++) {
      allEvents.push(...stepWorld(world, 1 / 60, fixedRng));
      if (allEvents.includes("win")) break;
    }

    expect(target.knocked).toBe(true);
    expect(standingCount(world)).toBe(0);
    expect(world.runToppled).toBe(1);
    expect(world.phase).toBe("LEVEL_CLEAR");
    expect(allEvents).toContain("crack");
    expect(allEvents).toContain("win");
  });

  it("damages wood/ice blocks and ricochets off static stone blocks", () => {
    const world = createWorld(3, fixedRng);
    const stone = world.blocks.find((b) => b.material === "stone")!;
    const ice = world.blocks.find((b) => b.material === "ice")!;
    const initialIceHp = ice.hp;

    // Hit stone block
    world.phase = "FLYING";
    world.activeBauble = {
      x: stone.x - stone.w / 2 - 5,
      y: stone.y,
      vx: 400,
      vy: 0,
      rot: 0,
      spin: 5,
      style: { main: "#ef4444", hi: "#fca5a5", dark: "#991b1b" },
      trail: [],
      hitCount: 0,
    };
    const stoneEvents = stepWorld(world, 1 / 60, fixedRng);
    expect(stoneEvents).toContain("hitStone");
    expect(world.activeBauble.vx).toBeLessThan(0);
    expect(stone.broken).toBe(false);

    // Hit ice block
    world.activeBauble = {
      x: ice.x - 5,
      y: ice.y,
      vx: 500,
      vy: 0,
      rot: 0,
      spin: 5,
      style: { main: "#ef4444", hi: "#fca5a5", dark: "#991b1b" },
      trail: [],
      hitCount: 0,
    };
    const iceEvents = stepWorld(world, 1 / 60, fixedRng);
    expect(iceEvents).toContain("hitWood");
    expect(ice.hp).toBeLessThan(initialIceHp);
  });

  it("enforces 3-bauble limit -> returns to AIM if ammo remains, or GAME_OVER when ammoLeft is 0", () => {
    const world = createWorld(1, fixedRng);

    // Simulate 2 misses -> should return to AIM
    for (let shot = 0; shot < 2; shot++) {
      world.dragging = true;
      updatePull(world, SLING_X - 30, SLING_Y - 10);
      releaseSlingshot(world);
      // Place bauble offscreen left so it settles immediately
      world.activeBauble!.x = -100;
      world.activeBauble!.y = GROUND_Y - 20;

      for (let i = 0; i < 60; i++) {
        stepWorld(world, 1 / 60, fixedRng);
        if (world.phase === "AIM") break;
      }
      expect(world.phase).toBe("AIM");
    }
    expect(world.ammoLeft).toBe(1);

    // 3rd miss -> ammoLeft becomes 0 -> GAME_OVER
    world.dragging = true;
    updatePull(world, SLING_X - 30, SLING_Y - 10);
    releaseSlingshot(world);
    expect(world.ammoLeft).toBe(0);
    world.activeBauble!.x = -100;
    world.activeBauble!.y = GROUND_Y - 20;

    const events: string[] = [];
    for (let i = 0; i < 60; i++) {
      events.push(...stepWorld(world, 1 / 60, fixedRng));
      if (world.phase === "GAME_OVER") break;
    }
    expect(world.phase).toBe("GAME_OVER");
    expect(events).toContain("fail");
    expect(standingCount(world)).toBe(3);
  });

  it("tracks level unlock progression and top 5 runs in score records", () => {
    let scores: NutcrackerScores = { ...EMPTY_NUTCRACKER_SCORES, top: [] };
    scores = advanceBestLevel(scores, 3);
    expect(scores.bestLevel).toBe(3);
    // Lower level should not downgrade bestLevel
    scores = advanceBestLevel(scores, 2);
    expect(scores.bestLevel).toBe(3);

    for (let i = 1; i <= 6; i++) {
      scores = recordRunEnd(scores, i, i * 2, `Dec ${10 + i}`);
    }
    expect(scores.bestLevel).toBe(6);
    expect(scores.totalToppled).toBe(2 + 4 + 6 + 8 + 10 + 12);
    expect(scores.top).toHaveLength(5);
    expect(scores.top[0]).toEqual({ level: 6, toppled: 12, date: "Dec 16" });
    expect(scores.top[4]).toEqual({ level: 2, toppled: 4, date: "Dec 12" });
  });

  it("settles cleanly on Level 5 first stone platform after destroying the wooden beam", () => {
    const world = createWorld(5, fixedRng);
    // Destroy the top wooden beam above the first platform (midX=605, midY=376, beam at midY-88)
    const topBeam = world.blocks.find((b) => b.material === "wood" && b.w === 134)!;
    topBeam.broken = true;

    world.dragging = true;
    updatePull(world, SLING_X - 30, SLING_Y);
    releaseSlingshot(world);
    world.settleTimer = 0;
    world.activeBauble = {
      x: 605,
      y: 345,
      vx: 15,
      vy: 20,
      rot: 0,
      spin: 0,
      style: { main: "#ef4444", hi: "#fca5a5", dark: "#991b1b" },
      trail: [],
      hitCount: 0,
    };

    let stoneHits = 0;
    let settledAtTimer = 0;
    for (let i = 0; i < 150; i++) {
      const ev = stepWorld(world, 1 / 60, fixedRng);
      stoneHits += ev.filter((e) => e === "hitStone").length;
      if (world.phase === "AIM") {
        settledAtTimer = world.settleTimer;
        break;
      }
    }

    expect(world.phase).toBe("AIM");
    expect(settledAtTimer).toBeLessThan(2.2);
    expect(stoneHits).toBeLessThanOrEqual(2);
  });

  it("does not bounce backwards off a stone platform corner", () => {
    const world = createWorld(5, fixedRng);
    world.phase = "FLYING";
    world.ammoLeft = 2;
    world.activeBauble = {
      x: 692,
      y: 355,
      vx: 80,
      vy: 20,
      rot: 0,
      spin: 2,
      style: { main: "#ef4444", hi: "#fca5a5", dark: "#991b1b" },
      trail: [],
      hitCount: 0,
    };

    for (let i = 0; i < 10; i++) {
      stepWorld(world, 1 / 60, fixedRng);
    }

    expect(world.activeBauble?.vx).toBeGreaterThan(0);
  });

  it("uses rotated bounds for rotated wood/ice blocks so empty air does not trigger invisible hits", () => {
    const world = createWorld(5, fixedRng);
    const pillar = world.blocks.find((b) => b.material === "wood" && b.w === 16 && b.h === 68)!;
    // Clear other blocks and nutcrackers so we isolate collision against the rotated pillar
    for (const blk of world.blocks) {
      if (blk !== pillar) blk.broken = true;
    }
    world.nutcrackers = [];
    pillar.rot = Math.PI / 2;

    expect(circleRectHit(pillar.x, pillar.y - 28, 12, pillar.x, pillar.y, pillar.w, pillar.h, pillar.rot)).toBe(
      false
    );

    world.phase = "FLYING";
    world.ammoLeft = 2;
    world.activeBauble = {
      x: pillar.x - 10,
      y: pillar.y - 28,
      vx: 200,
      vy: 0,
      rot: 0,
      spin: 5,
      style: { main: "#ef4444", hi: "#fca5a5", dark: "#991b1b" },
      trail: [],
      hitCount: 0,
    };

    const events = stepWorld(world, 1 / 60, fixedRng);
    expect(events).not.toContain("hitWood");
    expect(world.activeBauble.vx).toBe(200);
  });
});
