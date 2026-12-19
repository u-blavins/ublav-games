import { describe, expect, it } from "vitest";
import {
  createWorld,
  groundY,
  LAUNCH_X,
  MAX_TRIES,
  recordTryScore,
  startJump,
  stepWorld,
  swingBat,
} from "./engine";
import { EMPTY_SMACK_SCORES } from "../../shared/storage";

const fixedRng = () => 0.5;

describe("smack-the-grinch engine", () => {
  it("transitions READY -> FALLING on startJump", () => {
    const world = createWorld(800, 600, fixedRng);
    const events = startJump(world);
    expect(events).toEqual(["jump"]);
    expect(world.phase).toBe("FALLING");
    expect(world.grinch.vx).toBeGreaterThan(0);
    expect(world.grinch.vy).toBeLessThan(0);
  });

  it("hits when Grinch is in strike zone and ignores double swings", () => {
    const world = createWorld(800, 600, fixedRng);
    startJump(world);
    world.grinch.x = LAUNCH_X + 12;
    world.grinch.y = groundY(world.height) - 62;

    const first = swingBat(world, fixedRng);
    expect(first.hit).toBe(true);
    expect(first.quality).toBeGreaterThan(0.9);
    expect(world.phase).toBe("FLYING");
    expect(world.grinch.vx).toBeGreaterThan(700);
    expect(world.grinch.vy).toBeLessThan(0);

    const second = swingBat(world, fixedRng);
    expect(second.hit).toBe(false);
  });

  it("misses when Grinch is outside the strike zone", () => {
    const world = createWorld(800, 600, fixedRng);
    startJump(world);
    // Grinch is still near cliff top, far above strike zone
    const outcome = swingBat(world, fixedRng);
    expect(outcome.hit).toBe(false);
    expect(world.phase).toBe("FALLING");
  });

  it("faceplants when FALLING Grinch hits the ground without a bat hit", () => {
    const world = createWorld(800, 600, fixedRng);
    startJump(world);
    let landed = false;
    for (let i = 0; i < 120; i++) {
      const events = stepWorld(world, 1 / 60, fixedRng);
      if (events.includes("landed")) {
        landed = true;
        break;
      }
    }
    expect(landed).toBe(true);
    expect(world.phase).toBe("LANDED");
    expect(world.grinch.stuck).toBe(true);
  });

  it("triggers bauble explosion boost when flying Grinch hits a bauble", () => {
    const world = createWorld(800, 600, fixedRng);
    world.phase = "FLYING";
    const bauble = world.baubles[0];
    const gY = groundY(world.height);
    world.grinch.x = bauble.x;
    world.grinch.y = gY - bauble.r;
    world.grinch.vx = 300;
    world.grinch.vy = 50;

    const events = stepWorld(world, 1 / 60, fixedRng);
    expect(events).toContain("baubleBoom");
    expect(bauble.exploded).toBe(true);
    expect(world.grinch.baublesHit).toBe(1);
    expect(world.grinch.vy).toBeLessThan(-300);
  });

  it("computes result tags, sorts top 5 hits, and updates bestTotal on try 5", () => {
    const world = createWorld(800, 600, fixedRng);
    world.grinch.x = LAUNCH_X + 270 * 14; // 270.0m

    const r1 = recordTryScore(EMPTY_SMACK_SCORES, world, [], 1, "Dec 19");
    expect(r1.result.dist).toBe(270);
    expect(r1.result.isNewBest).toBe(true);
    expect(r1.result.tag).toBe("🔥 NEW PERSONAL BEST!");
    expect(r1.result.roundComplete).toBe(false);

    // Non-record legendary hit (>= 260m)
    const highScores = { bestHit: 400, bestTotal: 0, topHits: [{ dist: 400, date: "Dec 18" }] };
    const r2 = recordTryScore(highScores, world, [100, 100, 100, 100], MAX_TRIES, "Dec 19");
    expect(r2.result.tag).toBe("🎄 LEGENDARY SMACK!");
    expect(r2.result.roundComplete).toBe(true);
    expect(r2.scores.bestTotal).toBe(670);

    // Faceplant (0m)
    world.grinch.x = LAUNCH_X;
    const r3 = recordTryScore(highScores, world, [], 1, "Dec 19");
    expect(r3.result.tag).toBe("❄️ SNOW FACEPLANT!");
  });
});
