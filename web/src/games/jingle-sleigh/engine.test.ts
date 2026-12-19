import { beforeEach, describe, expect, it } from "vitest";
import { STORAGE_KEYS } from "../../shared/storage";
import {
  createJingleSleighWorld,
  EMPTY_JINGLE_SLEIGH_SCORES,
  FLAP_VY,
  flapJingleSleigh,
  getMedalForScore,
  GRAVITY,
  groundY,
  loadJingleSleighScores,
  recordJingleSleighRun,
  resetJingleSleighScores,
  saveJingleSleighScores,
  stepJingleSleighWorld,
} from "./engine";

const fixedRng = () => 0.5;

describe("jingle-sleigh engine", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("flaps to start, applies flap velocity and gravity", () => {
    const world = createJingleSleighWorld(800, 600, fixedRng);
    expect(world.phase).toBe("READY");
    expect(world.obstacles).toHaveLength(0);

    const flapResult = flapJingleSleigh(world, fixedRng);
    expect(flapResult.started).toBe(true);
    expect(flapResult.flapped).toBe(true);
    expect(flapResult.events).toEqual(["flap"]);
    expect(world.phase).toBe("PLAYING");
    expect(world.sleigh.vy).toBe(FLAP_VY);
    expect(world.obstacles.length).toBeGreaterThan(0);

    const startY = world.sleigh.y;
    const dt = 0.05;
    stepJingleSleighWorld(world, dt, fixedRng);
    const expectedVy = FLAP_VY + GRAVITY * dt;
    expect(world.sleigh.vy).toBeCloseTo(expectedVy, 5);
    expect(world.sleigh.y).toBeCloseTo(startY + expectedVy * dt, 5);
  });

  it("increments score when clearing an obstacle center", () => {
    const world = createJingleSleighWorld(800, 600, fixedRng);
    world.phase = "PLAYING";
    world.sleigh.y = 250;
    world.sleigh.vy = 0;
    world.obstacles = [
      {
        x: world.sleigh.x - 32, // center (x + 31) is just behind sleigh.x
        w: 62,
        gapTop: 150,
        gapBot: 350,
        passed: false,
        style: "chimney",
        gift: null,
      },
    ];

    const { events } = stepJingleSleighWorld(world, 1 / 60, fixedRng);
    expect(events).toContain("score");
    expect(world.score).toBe(1);
    expect(world.obstacles[0].passed).toBe(true);
  });

  it("collects bonus presents inside obstacle gaps", () => {
    const world = createJingleSleighWorld(800, 600, fixedRng);
    world.phase = "PLAYING";
    world.sleigh.y = 250;
    world.sleigh.vy = 0;
    world.obstacles = [
      {
        x: world.sleigh.x - 31,
        w: 62,
        gapTop: 150,
        gapBot: 350,
        passed: false,
        style: "tree",
        gift: {
          y: 250,
          collected: false,
          color: "#ef4444",
        },
      },
    ];

    const { events } = stepJingleSleighWorld(world, 1 / 60, fixedRng);
    expect(events).toContain("gift");
    expect(world.runGifts).toBe(1);
    expect(world.obstacles[0].gift?.collected).toBe(true);
    expect(world.popups).toHaveLength(1);
    expect(world.popups[0].text).toBe("+1 🎁");
  });

  it("triggers game over on chimney, candy tower, and snowbank collisions", () => {
    // Chimney collision
    const chimneyWorld = createJingleSleighWorld(800, 600, fixedRng);
    chimneyWorld.phase = "PLAYING";
    chimneyWorld.sleigh.y = 320;
    chimneyWorld.sleigh.vy = 0;
    chimneyWorld.obstacles = [
      {
        x: chimneyWorld.sleigh.x - 10,
        w: 62,
        gapTop: 120,
        gapBot: 280,
        passed: false,
        style: "chimney",
        gift: null,
      },
    ];
    const chimneyCrash = stepJingleSleighWorld(chimneyWorld, 1 / 60, fixedRng);
    expect(chimneyWorld.phase).toBe("DEAD");
    expect(chimneyCrash.events).toContain("crash");
    expect(chimneyCrash.death?.reason).toBe("🧱 CLIPPED A CHIMNEY!");

    // Candy tower (top pillar) collision
    const towerWorld = createJingleSleighWorld(800, 600, fixedRng);
    towerWorld.phase = "PLAYING";
    towerWorld.sleigh.y = 100;
    towerWorld.sleigh.vy = 0;
    towerWorld.obstacles = [
      {
        x: towerWorld.sleigh.x - 10,
        w: 62,
        gapTop: 140,
        gapBot: 300,
        passed: false,
        style: "tree",
        gift: null,
      },
    ];
    const towerCrash = stepJingleSleighWorld(towerWorld, 1 / 60, fixedRng);
    expect(towerWorld.phase).toBe("DEAD");
    expect(towerCrash.events).toContain("crash");
    expect(towerCrash.death?.reason).toBe("🍬 HIT A CANDY TOWER!");

    // Snowbank ground collision
    const groundWorld = createJingleSleighWorld(800, 600, fixedRng);
    groundWorld.phase = "PLAYING";
    groundWorld.sleigh.y = groundY(600) - 10;
    groundWorld.sleigh.vy = 100;
    const groundCrash = stepJingleSleighWorld(groundWorld, 1 / 60, fixedRng);
    expect(groundWorld.phase).toBe("DEAD");
    expect(groundCrash.events).toContain("crash");
    expect(groundCrash.death?.reason).toBe("❄️ SNOWBANK LANDING!");
  });

  it("persists scores under jingle_sleigh_scores_v1, caps top 5, and awards medals", () => {
    expect(STORAGE_KEYS.jingleSleigh).toBe("jingle_sleigh_scores_v1");

    let scores = EMPTY_JINGLE_SLEIGH_SCORES;
    for (const s of [8, 32, 16, 52, 24, 12]) {
      scores = recordJingleSleighRun(scores, s, 2, "Dec 19");
    }
    expect(scores.best).toBe(52);
    expect(scores.totalGifts).toBe(12);
    expect(scores.top.map((r) => r.score)).toEqual([52, 32, 24, 16, 12]);

    saveJingleSleighScores(scores);
    const loaded = loadJingleSleighScores();
    expect(loaded).toEqual(scores);

    const reset = resetJingleSleighScores();
    expect(reset).toEqual(EMPTY_JINGLE_SLEIGH_SCORES);
    expect(loadJingleSleighScores()).toEqual(EMPTY_JINGLE_SLEIGH_SCORES);

    expect(getMedalForScore(50)).toBe("🌟");
    expect(getMedalForScore(30)).toBe("🥇");
    expect(getMedalForScore(15)).toBe("🥈");
    expect(getMedalForScore(5)).toBe("🥉");
    expect(getMedalForScore(4)).toBe("");
  });
});
