import { describe, expect, it } from "vitest";
import { EMPTY_ELF_SLING_SCORES } from "../../shared/storage";
import {
  createElfSlingWorld,
  createPlayers,
  PIVOT_X,
  PIXELS_PER_METER,
  prepareTurnState,
  recordElfSlingTurn,
  releaseElf,
  stepElfSlingWorld,
} from "./engine";

const fixedRng = () => 0.5;

describe("elf-sling engine", () => {
  it("creates 4 players with human/CPU split and custom names", () => {
    const p1 = createPlayers(1, ["Alice"]);
    expect(p1).toHaveLength(4);
    expect(p1[0]).toMatchObject({ name: "Alice", isCpu: false });
    expect(p1[1]).toMatchObject({ name: "Tinsel (CPU)", isCpu: true });
    expect(p1[3]).toMatchObject({ name: "Sparkle (CPU)", isCpu: true });

    const p4 = createPlayers(4);
    expect(p4.every((p) => !p.isCpu)).toBe(true);
  });

  it("auto-pumps pendulum on sign change and clamps max angle", () => {
    const world = createElfSlingWorld(800, 600, fixedRng);
    prepareTurnState(world, false, fixedRng);
    world.phase = "SWINGING";
    world.theta = -0.01;
    world.omega = 1.5;
    world.lastSign = -1;

    const events = stepElfSlingWorld(world, 0.02, false, fixedRng);
    expect(events).toContain("whoosh");
    expect(world.omega).toBeGreaterThan(1.5);

    world.theta = 2.0;
    world.omega = 1.0;
    stepElfSlingWorld(world, 0.016, false, fixedRng);
    expect(world.theta).toBeLessThanOrEqual(1.42);
  });

  it("releases elf into FLYING state with forward and upward velocity", () => {
    const world = createElfSlingWorld(800, 600, fixedRng);
    prepareTurnState(world, false, fixedRng);
    world.phase = "SWINGING";
    world.theta = 0.7;
    world.omega = 3.2;

    const events = releaseElf(world, fixedRng);
    expect(events).toEqual(["release"]);
    expect(world.phase).toBe("FLYING");
    expect(world.elf.vx).toBeGreaterThan(0);
    expect(world.elf.vy).toBeLessThan(0);
    expect(world.releaseAngleDeg).toBe(Math.round((0.7 * 180) / Math.PI));
  });

  it("auto-releases when timer hits 0 or when CPU reaches target", () => {
    const world = createElfSlingWorld(800, 600, fixedRng);
    prepareTurnState(world, false, fixedRng);
    world.phase = "SWINGING";
    world.timeLeft = 0.01;

    const timerEvents = stepElfSlingWorld(world, 0.02, false, fixedRng);
    expect(timerEvents).toContain("release");
    expect(world.phase).toBe("FLYING");

    const cpuWorld = createElfSlingWorld(800, 600, fixedRng);
    prepareTurnState(cpuWorld, true, fixedRng);
    cpuWorld.phase = "SWINGING";
    cpuWorld.timeLeft = cpuWorld.cpuTargetTime;
    cpuWorld.theta = cpuWorld.cpuTargetAngle + 0.05;
    cpuWorld.omega = 2.5;

    const cpuEvents = stepElfSlingWorld(cpuWorld, 0.016, true, fixedRng);
    expect(cpuEvents).toContain("release");
    expect(cpuWorld.phase).toBe("FLYING");
  });

  it("lands after flying and emits plop + landed", () => {
    const world = createElfSlingWorld(800, 600, fixedRng);
    prepareTurnState(world, false, fixedRng);
    world.phase = "SWINGING";
    world.theta = 0.65;
    world.omega = 2.8;
    releaseElf(world, fixedRng);

    let landed = false;
    for (let i = 0; i < 600; i++) {
      const events = stepElfSlingWorld(world, 1 / 60, false, fixedRng);
      if (events.includes("landed")) {
        expect(events).toContain("plop");
        landed = true;
        break;
      }
    }
    expect(landed).toBe(true);
    expect(world.phase).toBe("LANDED");
  });

  it("records human scores, ignores CPU scores, and computes result tags", () => {
    const world = createElfSlingWorld(800, 600, fixedRng);
    world.elf.x = PIVOT_X + 160 * PIXELS_PER_METER; // 160m

    const [human, cpu] = createPlayers(1, ["Jingle"]);

    const r1 = recordElfSlingTurn(EMPTY_ELF_SLING_SCORES, human, world);
    expect(r1.dist).toBe(160);
    expect(r1.result.isRecord).toBe(true);
    expect(r1.result.tag).toBe("🔥 NEW PERSONAL RECORD!");
    expect(r1.scores.best).toBe(160);
    expect(r1.scores.top).toHaveLength(1);

    // Non-record >= 150m
    const r2 = recordElfSlingTurn({ best: 200, top: [] }, human, world);
    expect(r2.result.clearedTree).toBe(true);
    expect(r2.result.tag).toBe("🎄 CLEARED THE GREAT TREE!");

    // CPU flight should not modify saved records
    const rCpu = recordElfSlingTurn(r1.scores, cpu, world);
    expect(rCpu.scores).toEqual(r1.scores);
    expect(rCpu.result.isRecord).toBe(false);
  });

  it("bends the rope opposite to swing motion and damps loose rope after release", () => {
    const world = createElfSlingWorld(800, 600, fixedRng);
    prepareTurnState(world, false, fixedRng);
    world.phase = "SWINGING";
    world.theta = 0.2;
    world.omega = 2.5;

    stepElfSlingWorld(world, 0.05, false, fixedRng);
    expect(world.ropeBend).toBeLessThan(0);

    releaseElf(world, fixedRng);
    const initialLooseOmega = Math.abs(world.looseOmega);
    for (let i = 0; i < 60; i++) {
      stepElfSlingWorld(world, 1 / 60, false, fixedRng);
    }
    expect(Math.abs(world.looseOmega)).toBeLessThan(initialLooseOmega);
  });

  it("handles backwards release without soft-locking and shows WRONG WAY", () => {
    const world = createElfSlingWorld(800, 600, fixedRng);
    prepareTurnState(world, false, fixedRng);
    world.phase = "SWINGING";
    world.theta = -0.5;
    world.omega = -2.5;
    releaseElf(world, fixedRng);
    expect(world.elf.vx).toBeLessThan(0);

    let landed = false;
    for (let i = 0; i < 600; i++) {
      const events = stepElfSlingWorld(world, 1 / 60, false, fixedRng);
      if (events.includes("landed")) {
        landed = true;
        break;
      }
    }
    expect(landed).toBe(true);
    expect(world.phase).toBe("LANDED");

    const [human] = createPlayers(1, ["Jingle"]);
    const recorded = recordElfSlingTurn(EMPTY_ELF_SLING_SCORES, human, world);
    expect(recorded.dist).toBe(0);
    expect(recorded.result.tag).toBe("🙃 WRONG WAY!");
  });
});
