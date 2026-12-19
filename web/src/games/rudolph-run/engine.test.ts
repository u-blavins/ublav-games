import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STORAGE_KEYS } from "../../shared/storage";
import {
  createRudolphWorld,
  duckRudolph,
  FAST_FALL_VY,
  groundY,
  INITIAL_SPEED,
  isDucking,
  JUMP_VY,
  jumpRudolph,
  loadRudolphRunScores,
  MAX_SPEED,
  recordRudolphRun,
  releaseDuck,
  resetRudolphRunScores,
  resetRudolphWorld,
  saveRudolphRunScores,
  stepRudolphWorld,
} from "./engine";
import { EMPTY_RUDOLPH_RUN_SCORES } from "./types";

const fixedRng = () => 0.5;

describe("rudolph-run engine", () => {
  describe("jump and fast-fall/duck physics", () => {
    it("transitions from READY to PLAYING on jump, launches upward, and lands back on ground", () => {
      const world = createRudolphWorld(800, 600, fixedRng);
      const gY = groundY(600);
      expect(world.phase).toBe("READY");
      expect(world.rudolph.onGround).toBe(true);
      expect(world.rudolph.y).toBe(gY);

      const jumped = jumpRudolph(world, fixedRng);
      expect(jumped).toBe(true);
      expect(world.phase).toBe("PLAYING");
      expect(world.rudolph.onGround).toBe(false);
      expect(world.rudolph.vy).toBe(JUMP_VY);

      // Double jump in mid-air is ignored
      expect(jumpRudolph(world, fixedRng)).toBe(false);

      // Step until landing
      for (let i = 0; i < 60; i++) {
        stepRudolphWorld(world, 1 / 60, fixedRng);
      }
      expect(world.rudolph.onGround).toBe(true);
      expect(world.rudolph.y).toBe(gY);
      expect(world.rudolph.vy).toBe(0);
    });

    it("fast-falls when ducking in mid-air and holds/releases duck on ground", () => {
      const world = createRudolphWorld(800, 600, fixedRng);
      jumpRudolph(world, fixedRng);
      expect(world.rudolph.onGround).toBe(false);
      expect(world.rudolph.vy).toBeLessThan(0);

      // Ducking mid-air triggers fast-fall
      const duckedInAir = duckRudolph(world, false);
      expect(duckedInAir).toBe(true);
      expect(world.rudolph.vy).toBe(FAST_FALL_VY);
      expect(isDucking(world.rudolph)).toBe(false); // not on ground yet

      // Land quickly
      for (let i = 0; i < 20; i++) {
        stepRudolphWorld(world, 1 / 60, fixedRng);
      }
      expect(world.rudolph.onGround).toBe(true);
      expect(isDucking(world.rudolph)).toBe(true);

      releaseDuck(world);
      expect(isDucking(world.rudolph)).toBe(false);
    });

    it("supports timed swipe-down ducking", () => {
      const world = createRudolphWorld(800, 600, fixedRng);
      expect(duckRudolph(world, true)).toBe(true);
      expect(world.phase).toBe("PLAYING");
      expect(isDucking(world.rudolph)).toBe(true);

      // Advance 0.7s so duckTimer expires
      for (let i = 0; i < 14; i++) {
        stepRudolphWorld(world, 0.05, fixedRng);
      }
      expect(isDucking(world.rudolph)).toBe(false);
    });
  });

  describe("ground vs aerial obstacle collision", () => {
    it("crashes on ground obstacle (snowman) when standing", () => {
      const world = createRudolphWorld(800, 600, fixedRng);
      world.phase = "PLAYING";
      const gY = groundY(600);
      world.obstacles.push({
        kind: "snowman",
        x: world.rudolph.x,
        y: gY - 52,
        w: 32,
        h: 52,
        aerial: false,
      });

      const { events, death } = stepRudolphWorld(world, 1 / 60, fixedRng);
      expect(world.phase).toBe("DEAD");
      expect(events).toContain("crash");
      expect(death?.reason).toBe("⛄ BUMPED A SNOWMAN!");
    });

    it("crashes on aerial obstacle when standing, but ducks safely underneath", () => {
      const gY = groundY(600);

      // Standing: hits robin
      const worldStand = createRudolphWorld(800, 600, fixedRng);
      worldStand.phase = "PLAYING";
      worldStand.obstacles.push({
        kind: "robin",
        x: worldStand.rudolph.x,
        y: gY - 38 - 26,
        w: 44,
        h: 28,
        aerial: true,
        wingPhase: 0,
      });
      const standRes = stepRudolphWorld(worldStand, 1 / 60, fixedRng);
      expect(worldStand.phase).toBe("DEAD");
      expect(standRes.death?.reason).toBe("🐦 DUCK UNDER THE CHRISTMAS ROBIN!");

      // Ducking: glides underneath biplane safely
      const worldDuck = createRudolphWorld(800, 600, fixedRng);
      worldDuck.phase = "PLAYING";
      duckRudolph(worldDuck, false);
      worldDuck.obstacles.push({
        kind: "biplane",
        x: worldDuck.rudolph.x,
        y: gY - 38 - 26,
        w: 54,
        h: 28,
        aerial: true,
        wingPhase: 0,
      });
      const duckRes = stepRudolphWorld(worldDuck, 1 / 60, fixedRng);
      expect(worldDuck.phase).toBe("PLAYING");
      expect(duckRes.death).toBeUndefined();
    });
  });

  describe("distance progression, treats, and speed scaling", () => {
    it("advances distance, scales speed up to MAX_SPEED, and emits milestones", () => {
      const world = createRudolphWorld(800, 600, fixedRng);
      world.phase = "PLAYING";
      world.nextSpawnIn = 999; // keep track clear for progression check

      expect(world.speed).toBe(INITIAL_SPEED);

      // Step 1 second
      for (let i = 0; i < 20; i++) {
        stepRudolphWorld(world, 0.05, fixedRng);
      }
      expect(world.distance).toBeGreaterThan(15);
      expect(world.speed).toBeGreaterThan(INITIAL_SPEED);

      // Near milestone 100m
      world.distance = 99.8;
      const { events } = stepRudolphWorld(world, 0.05, fixedRng);
      expect(world.lastMilestone).toBe(1);
      expect(events).toContain("milestone");

      // Speed caps at MAX_SPEED at high distance
      world.distance = 2000;
      stepRudolphWorld(world, 0.05, fixedRng);
      expect(world.speed).toBe(MAX_SPEED);
    });

    it("collects carrot treats for +10m bonus", () => {
      const world = createRudolphWorld(800, 600, fixedRng);
      world.phase = "PLAYING";
      world.nextSpawnIn = 999;
      world.treats.push({
        x: world.rudolph.x,
        y: world.rudolph.y - 25,
        collected: false,
      });

      const { events } = stepRudolphWorld(world, 1 / 60, fixedRng);
      expect(events).toContain("treat");
      expect(world.runTreats).toBe(1);
      expect(world.distance).toBeGreaterThanOrEqual(10);
    });

    it("resets world state cleanly", () => {
      const world = createRudolphWorld(800, 600, fixedRng);
      world.phase = "DEAD";
      world.distance = 250;
      world.runTreats = 4;
      world.speed = 500;
      resetRudolphWorld(world);

      expect(world.phase).toBe("READY");
      expect(world.distance).toBe(0);
      expect(world.runTreats).toBe(0);
      expect(world.speed).toBe(INITIAL_SPEED);
      expect(world.obstacles).toEqual([]);
      expect(world.treats).toEqual([]);
    });
  });

  describe("score persistence", () => {
    beforeEach(() => {
      const store = new Map<string, string>();
      vi.stubGlobal("window", {
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => {
            store.set(k, v);
          },
          removeItem: (k: string) => {
            store.delete(k);
          },
        },
      });
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it("records best run, accumulates totalTreats, and caps top 5 runs", () => {
      let scores = EMPTY_RUDOLPH_RUN_SCORES;
      for (const s of [45, 120, 80, 310, 205, 95]) {
        scores = recordRudolphRun(scores, s, 2, "Dec 19");
      }
      expect(scores.best).toBe(310);
      expect(scores.totalTreats).toBe(12);
      expect(scores.top.map((r) => r.score)).toEqual([310, 205, 120, 95, 80]);
    });

    it("saves, loads, and resets scores under rudolph_run_scores_v1", () => {
      expect(STORAGE_KEYS.rudolphRun).toBe("rudolph_run_scores_v1");
      expect(loadRudolphRunScores()).toEqual(EMPTY_RUDOLPH_RUN_SCORES);

      const saved = recordRudolphRun(EMPTY_RUDOLPH_RUN_SCORES, 180, 3, "Dec 19");
      saveRudolphRunScores(saved);

      const raw = window.localStorage.getItem("rudolph_run_scores_v1");
      expect(raw).not.toBeNull();
      expect(JSON.parse(raw!)).toEqual({
        best: 180,
        totalTreats: 3,
        top: [{ score: 180, treats: 3, date: "Dec 19" }],
      });

      expect(loadRudolphRunScores()).toEqual(saved);

      const cleared = resetRudolphRunScores();
      expect(cleared).toEqual(EMPTY_RUDOLPH_RUN_SCORES);
      expect(loadRudolphRunScores()).toEqual(EMPTY_RUDOLPH_RUN_SCORES);
    });
  });
});
