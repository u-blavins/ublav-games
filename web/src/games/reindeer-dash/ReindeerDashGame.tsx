import { useCallback, useEffect, useRef, useState } from "react";
import { sound } from "../../shared/audio";
import { GameHud } from "../../shared/components/GameHud";
import { ScoreModal } from "../../shared/components/ScoreModal";
import { useGameCanvas } from "../../shared/hooks/useGameCanvas";
import {
  loadReindeerDashScores,
  resetReindeerDashScores,
  saveReindeerDashScores,
  type ReindeerDashScores,
} from "../../shared/storage";
import {
  createReindeerWorld,
  recordReindeerRun,
  resetReindeerWorld,
  resizeReindeerWorld,
  stepReindeerWorld,
  tryMovePlayer,
} from "./engine";
import { renderReindeerWorld } from "./renderer";
import type { DeathInfo, Direction, ReindeerEvent, ReindeerWorld } from "./types";
import "./ReindeerDashGame.css";

function playReindeerSfx(events: ReindeerEvent[]): void {
  for (const ev of events) {
    if (ev === "hop") {
      sound.playTone(340, 520, 0.08, "triangle", 0.11);
    } else if (ev === "bell") {
      sound.playTone(880, 1320, 0.12, "sine", 0.14);
      setTimeout(() => sound.playTone(1320, 1760, 0.12, "sine", 0.1), 55);
    } else if (ev === "splash") {
      sound.playTone(260, 70, 0.25, "sawtooth", 0.15);
    } else if (ev === "crash") {
      sound.playTone(180, 45, 0.24, "square", 0.18);
    } else if (ev === "trainBell") {
      sound.playTone(1046, 988, 0.14, "triangle", 0.1);
    }
  }
}

export function ReindeerDashGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<ReindeerWorld | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);

  const [scores, setScores] = useState<ReindeerDashScores>(() => loadReindeerDashScores());
  const scoresRef = useRef(scores);

  const [score, setScore] = useState(0);
  const lastScoreRef = useRef(0);
  const [runBells, setRunBells] = useState(0);
  const lastBellsRef = useRef(0);
  const [showPrompt, setShowPrompt] = useState(true);
  const [death, setDeath] = useState<DeathInfo | null>(null);
  const [scoresOpen, setScoresOpen] = useState(false);
  const scoresOpenRef = useRef(false);
  const [muted, setMuted] = useState(() => sound.isMuted());

  useEffect(() => {
    scoresRef.current = scores;
  }, [scores]);

  useEffect(() => {
    scoresOpenRef.current = scoresOpen;
  }, [scoresOpen]);

  const handleMove = useCallback((dir: Direction) => {
    if (scoresOpenRef.current) return;
    const world = worldRef.current;
    if (!world) return;
    const moved = tryMovePlayer(world, dir);
    if (moved) {
      setShowPrompt(false);
      playReindeerSfx(["hop"]);
    }
  }, []);

  const handleReset = useCallback(() => {
    const world = worldRef.current;
    if (!world) return;
    resetReindeerWorld(world);
    lastScoreRef.current = 0;
    lastBellsRef.current = 0;
    setScore(0);
    setRunBells(0);
    setDeath(null);
    setShowPrompt(true);
  }, []);

  const handleDeath = useCallback((info: DeathInfo) => {
    const world = worldRef.current;
    if (!world) return;
    const updated = recordReindeerRun(scoresRef.current, world.score, world.runBells);
    saveReindeerDashScores(updated);
    scoresRef.current = updated;
    setScores(updated);
    setDeath(info);
  }, []);

  useGameCanvas(canvasRef, {
    onResize: (width, height) => {
      if (!worldRef.current) {
        worldRef.current = createReindeerWorld(width, height);
      } else {
        resizeReindeerWorld(worldRef.current, width, height);
      }
    },
    onFrame: (ctx, dt, dpr) => {
      const world = worldRef.current;
      if (!world) return;
      const result = stepReindeerWorld(world, dt);
      if (result.events.length > 0) {
        playReindeerSfx(result.events);
      }
      if (world.score !== lastScoreRef.current) {
        lastScoreRef.current = world.score;
        setScore(world.score);
      }
      if (world.runBells !== lastBellsRef.current) {
        lastBellsRef.current = world.runBells;
        setRunBells(world.runBells);
      }
      if (result.death) {
        handleDeath(result.death);
      }
      renderReindeerWorld(ctx, world, dpr);
    },
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const world = worldRef.current;
      if (world?.phase === "DEAD" && (e.code === "Space" || e.code === "Enter")) {
        e.preventDefault();
        handleReset();
        return;
      }
      if (e.code === "ArrowUp" || e.code === "KeyW" || e.code === "Space") {
        e.preventDefault();
        handleMove("up");
      } else if (e.code === "ArrowDown" || e.code === "KeyS") {
        e.preventDefault();
        handleMove("down");
      } else if (e.code === "ArrowLeft" || e.code === "KeyA") {
        e.preventDefault();
        handleMove("left");
      } else if (e.code === "ArrowRight" || e.code === "KeyD") {
        e.preventDefault();
        handleMove("right");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleMove, handleReset]);

  return (
    <div id="app" className="game-app reindeer-dash-app">
      <GameHud
        pills={[
          { label: "SCORE", value: String(score) },
          { label: "BEST", value: String(scores.best), gold: true },
          { label: "🔔", value: String(runBells) },
        ]}
        muted={muted}
        onToggleSound={() => setMuted(sound.toggleMute())}
        onOpenScores={() => setScoresOpen(true)}
      />

      <main className="stage">
        <canvas
          ref={canvasRef}
          id="game"
          onPointerDown={(e) => {
            e.preventDefault();
            pointerStartRef.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerUp={(e) => {
            const start = pointerStartRef.current;
            if (!start) return;
            const dx = e.clientX - start.x;
            const dy = e.clientY - start.y;
            pointerStartRef.current = null;

            if (Math.hypot(dx, dy) < 24) {
              handleMove("up");
            } else if (Math.abs(dx) > Math.abs(dy)) {
              handleMove(dx > 0 ? "right" : "left");
            } else {
              handleMove(dy < 0 ? "up" : "down");
            }
          }}
        />

        <div className={showPrompt ? "prompt" : "prompt hidden"}>
          <div className="prompt-title">🦌 Reindeer Dash</div>
          <div className="prompt-sub">Tap to hop forward • Swipe or use arrows to dodge!</div>
        </div>

        <div className="dpad" aria-label="Directional controls">
          {(
            [
              { dir: "up", label: "Hop forward", glyph: "▲" },
              { dir: "left", label: "Hop left", glyph: "◀" },
              { dir: "down", label: "Hop back", glyph: "▼" },
              { dir: "right", label: "Hop right", glyph: "▶" },
            ] as const
          ).map((btn) => (
            <button
              key={btn.dir}
              className={`dpad-btn ${btn.dir}`}
              type="button"
              aria-label={btn.label}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleMove(btn.dir);
              }}
            >
              {btn.glyph}
            </button>
          ))}
        </div>

        {death && (
          <div className="overlay-card">
            <div className="card-tag">{death.reason}</div>
            <div className="card-big gold">{score}</div>
            <div className="card-sub">
              Best: {scores.best} • Bells collected: {runBells} 🔔
            </div>
            <button className="primary-btn" type="button" onClick={handleReset}>
              Dash Again!
            </button>
          </div>
        )}

        {scoresOpen && (
          <ScoreModal
            title="🏆 Reindeer Dash Scores"
            ariaLabel="Reindeer Dash Scores"
            stats={[
              { label: "Best Distance", value: String(scores.best), gold: true },
              { label: "Total Bells 🔔", value: String(scores.totalBells) },
            ]}
            listHeading="Top 5 Runs (Saved in Browser)"
            entries={scores.top.map((r, i) => ({
              key: `${r.score}-${r.date}-${i}`,
              left: (
                <span>
                  #{i + 1} — {r.date}
                </span>
              ),
              right: (
                <strong>
                  {r.score} ({r.bells} 🔔)
                </strong>
              ),
            }))}
            emptyText="No dashes yet — hop in!"
            onClose={() => setScoresOpen(false)}
            onReset={() => {
              const empty = resetReindeerDashScores();
              scoresRef.current = empty;
              setScores(empty);
            }}
          />
        )}
      </main>
    </div>
  );
}
