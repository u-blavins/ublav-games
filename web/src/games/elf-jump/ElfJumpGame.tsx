import { useCallback, useEffect, useRef, useState } from "react";
import { sound } from "../../shared/audio";
import { GameHud } from "../../shared/components/GameHud";
import { ScoreModal } from "../../shared/components/ScoreModal";
import { useGameCanvas } from "../../shared/hooks/useGameCanvas";
import {
  createWorld,
  loadElfJumpScores,
  recordRunScore,
  resetElfJumpScores,
  resetWorld,
  resizeWorld,
  saveElfJumpScores,
  stepWorld,
} from "./engine";
import { renderWorld } from "./renderer";
import type { ElfJumpScores, EngineEvent, InputState, WorldState } from "./types";
import "./ElfJumpGame.css";

function playEventSfx(events: EngineEvent[]): void {
  for (const ev of events) {
    if (ev === "bounce") {
      sound.playTone(320, 620, 0.1, "triangle", 0.12);
    } else if (ev === "snap") {
      sound.playTone(300, 110, 0.14, "sawtooth", 0.12);
      sound.playTone(540, 240, 0.09, "square", 0.08);
    } else if (ev === "boost") {
      sound.playTone(440, 1180, 0.22, "triangle", 0.14);
      setTimeout(() => sound.playTone(880, 1560, 0.16, "sine", 0.1), 70);
    } else if (ev === "fall") {
      sound.playTone(380, 75, 0.38, "sawtooth", 0.14);
    }
  }
}

export function ElfJumpGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<WorldState | null>(null);
  const inputRef = useRef<InputState>({ left: false, right: false, pointerDir: 0 });

  const [scores, setScores] = useState<ElfJumpScores>(() => loadElfJumpScores());
  const scoresRef = useRef<ElfJumpScores>(scores);

  const [score, setScore] = useState(0);
  const lastScoreRef = useRef(0);

  const [hasMoved, setHasMoved] = useState(false);
  const [gameOver, setGameOver] = useState<{ score: number; jumps: number } | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [muted, setMuted] = useState(() => sound.isMuted());

  const modalOpenRef = useRef(modalOpen);

  useEffect(() => {
    scoresRef.current = scores;
  }, [scores]);

  useEffect(() => {
    modalOpenRef.current = modalOpen;
  }, [modalOpen]);

  const handleRetry = useCallback(() => {
    const world = worldRef.current;
    if (!world) return;
    inputRef.current = { left: false, right: false, pointerDir: 0 };
    resetWorld(world);
    lastScoreRef.current = 0;
    setScore(0);
    setHasMoved(false);
    setGameOver(null);
    canvasRef.current?.focus({ preventScroll: true });
  }, []);

  const handleFall = useCallback(() => {
    const world = worldRef.current;
    if (!world) return;
    const nextScores = recordRunScore(scoresRef.current, world.score, world.runJumps);
    saveElfJumpScores(nextScores);
    scoresRef.current = nextScores;
    setScores(nextScores);
    setGameOver({ score: world.score, jumps: world.runJumps });
  }, []);

  useGameCanvas(canvasRef, {
    onResize: (width, height) => {
      if (!worldRef.current) {
        worldRef.current = createWorld(width, height);
      } else {
        resizeWorld(worldRef.current, width, height);
      }
    },
    onFrame: (ctx, dt, dpr) => {
      const world = worldRef.current;
      if (!world) return;
      const events = stepWorld(world, dt, inputRef.current);
      if (events.length > 0) {
        playEventSfx(events);
        if (events.includes("fall")) {
          handleFall();
        }
      }
      if (world.score !== lastScoreRef.current) {
        lastScoreRef.current = world.score;
        setScore(world.score);
      }
      renderWorld(ctx, world, dpr);
    },
  });

  useEffect(() => {
    const markMoved = () => {
      setHasMoved(true);
      if (worldRef.current) {
        worldRef.current.hasMoved = true;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (modalOpenRef.current) {
        if (e.code === "Escape") {
          setModalOpen(false);
        }
        return;
      }
      const world = worldRef.current;
      if (world && world.state === "DEAD" && (e.code === "Space" || e.code === "Enter")) {
        e.preventDefault();
        handleRetry();
        return;
      }
      if (e.code === "ArrowLeft" || e.code === "KeyA") {
        inputRef.current.left = true;
        markMoved();
      } else if (e.code === "ArrowRight" || e.code === "KeyD") {
        inputRef.current.right = true;
        markMoved();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA") {
        inputRef.current.left = false;
      } else if (e.code === "ArrowRight" || e.code === "KeyD") {
        inputRef.current.right = false;
      }
    };

    const clearPointer = () => {
      inputRef.current.pointerDir = 0;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("pointerup", clearPointer);
    window.addEventListener("pointercancel", clearPointer);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("pointerup", clearPointer);
      window.removeEventListener("pointercancel", clearPointer);
    };
  }, [handleRetry]);

  const updatePointerControl = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const relX = clientX - rect.left;
    inputRef.current.pointerDir = relX < rect.width * 0.5 ? -1 : 1;
    setHasMoved(true);
    if (worldRef.current) {
      worldRef.current.hasMoved = true;
    }
  };

  return (
    <div id="app" className="game-app elf-jump-app">
      <GameHud
        emoji="🧝"
        title="Elf Jump"
        pills={[
          { label: "HEIGHT", value: `${score}m` },
          { label: "BEST", value: `${scores.best}m`, gold: true },
        ]}
        muted={muted}
        onToggleSound={() => setMuted(sound.toggleMute())}
        onOpenScores={() => setModalOpen(true)}
        scoresAriaLabel="Leaderboard"
      />

      <main className="stage">
        <canvas
          ref={canvasRef}
          id="game"
          tabIndex={0}
          onPointerDown={(e) => {
            e.preventDefault();
            canvasRef.current?.focus({ preventScroll: true });
            if (worldRef.current?.state === "DEAD") return;
            updatePointerControl(e.clientX);
          }}
          onPointerMove={(e) => {
            if (inputRef.current.pointerDir !== 0 && worldRef.current?.state === "PLAYING") {
              updatePointerControl(e.clientX);
            }
          }}
        />

        <div className={hasMoved ? "prompt hidden" : "prompt"}>
          <div className="prompt-title">🧝 Elf Jump</div>
          <div className="prompt-sub">
            Use ◀ ▶ / A D or tap &amp; hold left/right to bounce up the candy canes!
          </div>
        </div>

        {gameOver && (
          <div className="overlay-card">
            <div className="card-tag">❄️ SNOW TUMBLE!</div>
            <div className="card-big gold">{gameOver.score}m</div>
            <div className="card-sub">
              Best Height: {scores.best}m • Jumps: {gameOver.jumps}
            </div>
            <button className="primary-btn" type="button" onClick={handleRetry}>
              Jump Again!
            </button>
          </div>
        )}
      </main>

      {modalOpen && (
        <ScoreModal
          title="🏆 Elf Jump Records"
          stats={[
            { label: "Highest Climb", value: `${scores.best}m`, gold: true },
            { label: "Total Jumps", value: String(scores.totalJumps) },
          ]}
          listHeading="Top 5 Climbs (Saved in Browser)"
          entries={scores.top.map((entry, idx) => ({
            key: `${entry.score}-${entry.date}-${idx}`,
            left: (
              <span>
                #{idx + 1} — {entry.date}
              </span>
            ),
            right: <strong>{entry.score}m</strong>,
          }))}
          emptyText="No climbs yet — bounce up!"
          onClose={() => setModalOpen(false)}
          onReset={() => {
            const empty = resetElfJumpScores();
            scoresRef.current = empty;
            setScores(empty);
          }}
        />
      )}
    </div>
  );
}
