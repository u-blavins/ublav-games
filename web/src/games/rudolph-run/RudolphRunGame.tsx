import { useCallback, useEffect, useRef, useState } from "react";
import { sound } from "../../shared/audio";
import { GameHud } from "../../shared/components/GameHud";
import { ScoreModal } from "../../shared/components/ScoreModal";
import { useGameCanvas } from "../../shared/hooks/useGameCanvas";
import {
  createRudolphWorld,
  duckRudolph,
  jumpRudolph,
  loadRudolphRunScores,
  recordRudolphRun,
  releaseDuck,
  resetRudolphRunScores,
  resetRudolphWorld,
  resizeRudolphWorld,
  saveRudolphRunScores,
  stepRudolphWorld,
} from "./engine";
import { renderRudolphWorld } from "./renderer";
import type { DeathInfo, RudolphEvent, RudolphRunScores, RudolphWorld } from "./types";
import "./RudolphRunGame.css";

function playRudolphSfx(events: RudolphEvent[]): void {
  for (const ev of events) {
    if (ev === "jump") {
      sound.playTone(340, 680, 0.11, "triangle", 0.12);
    } else if (ev === "duck") {
      sound.playTone(240, 150, 0.07, "sine", 0.08);
    } else if (ev === "treat") {
      sound.playTone(880, 1320, 0.1, "sine", 0.12);
      setTimeout(() => sound.playTone(1320, 1760, 0.1, "sine", 0.09), 50);
    } else if (ev === "milestone") {
      sound.playTone(587, 880, 0.12, "triangle", 0.11);
      setTimeout(() => sound.playTone(880, 1174, 0.14, "triangle", 0.1), 80);
    } else if (ev === "crash") {
      sound.playTone(190, 50, 0.25, "sawtooth", 0.17);
    }
  }
}

export function RudolphRunGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<RudolphWorld | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const swipeHandledRef = useRef(false);

  const [scores, setScores] = useState<RudolphRunScores>(() => loadRudolphRunScores());
  const scoresRef = useRef(scores);

  const [distance, setDistance] = useState(0);
  const lastDistanceRef = useRef(0);
  const [runTreats, setRunTreats] = useState(0);
  const lastTreatsRef = useRef(0);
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

  const handleReset = useCallback(() => {
    const world = worldRef.current;
    if (!world) return;
    resetRudolphWorld(world);
    lastDistanceRef.current = 0;
    lastTreatsRef.current = 0;
    setDistance(0);
    setRunTreats(0);
    setDeath(null);
    setShowPrompt(true);
    canvasRef.current?.focus({ preventScroll: true });
  }, []);

  const handleJump = useCallback(() => {
    if (scoresOpenRef.current) return;
    const world = worldRef.current;
    if (!world) return;
    if (world.phase === "DEAD") {
      if (world.deadLockTimer <= 0) {
        handleReset();
      }
      return;
    }
    const jumped = jumpRudolph(world);
    setShowPrompt(false);
    if (jumped) {
      playRudolphSfx(["jump"]);
    }
  }, [handleReset]);

  const handleDuck = useCallback((isSwipe = false) => {
    if (scoresOpenRef.current) return;
    const world = worldRef.current;
    if (!world) return;
    const ducked = duckRudolph(world, isSwipe);
    if (world.phase === "PLAYING") {
      setShowPrompt(false);
    }
    if (ducked) {
      playRudolphSfx(["duck"]);
    }
  }, []);

  const handleDeath = useCallback((info: DeathInfo) => {
    const world = worldRef.current;
    if (!world) return;
    const updated = recordRudolphRun(scoresRef.current, info.finalDistance, world.runTreats);
    saveRudolphRunScores(updated);
    scoresRef.current = updated;
    setScores(updated);
    setDeath(info);
  }, []);

  useGameCanvas(canvasRef, {
    onResize: (width, height) => {
      if (!worldRef.current) {
        worldRef.current = createRudolphWorld(width, height);
      } else {
        resizeRudolphWorld(worldRef.current, width, height);
      }
    },
    onFrame: (ctx, dt, dpr) => {
      const world = worldRef.current;
      if (!world) return;
      const result = stepRudolphWorld(world, dt);
      if (result.events.length > 0) {
        playRudolphSfx(result.events);
      }
      const flooredDist = Math.floor(world.distance);
      if (flooredDist !== lastDistanceRef.current) {
        lastDistanceRef.current = flooredDist;
        setDistance(flooredDist);
      }
      if (world.runTreats !== lastTreatsRef.current) {
        lastTreatsRef.current = world.runTreats;
        setRunTreats(world.runTreats);
      }
      if (result.death) {
        handleDeath(result.death);
      }
      renderRudolphWorld(ctx, world, dpr);
    },
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (scoresOpenRef.current) return;
      const world = worldRef.current;
      if (e.code === "Space" || e.key === " " || e.code === "ArrowUp" || e.code === "KeyW") {
        if (e.repeat) return;
        e.preventDefault();
        handleJump();
      } else if (e.code === "ArrowDown" || e.code === "KeyS") {
        e.preventDefault();
        handleDuck(false);
      } else if (
        world?.phase === "DEAD" &&
        e.code === "Enter" &&
        world.deadLockTimer <= 0
      ) {
        e.preventDefault();
        handleReset();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "ArrowDown" || e.code === "KeyS") {
        const world = worldRef.current;
        if (world) releaseDuck(world);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [handleDuck, handleJump, handleReset]);

  return (
    <div id="app" className="game-app rudolph-run-app">
      <GameHud
        pills={[
          { label: "DIST", value: `${distance}m` },
          { label: "BEST", value: `${scores.best}m`, gold: true },
          { label: "🥕", value: String(runTreats) },
        ]}
        muted={muted}
        onToggleSound={() => setMuted(sound.toggleMute())}
        onOpenScores={() => setScoresOpen(true)}
      />

      <main className="stage">
        <canvas
          ref={canvasRef}
          id="game"
          tabIndex={0}
          onPointerDown={(e) => {
            e.preventDefault();
            canvasRef.current?.focus({ preventScroll: true });
            touchStartRef.current = { x: e.clientX, y: e.clientY };
            swipeHandledRef.current = false;
          }}
          onPointerMove={(e) => {
            const start = touchStartRef.current;
            if (!start || swipeHandledRef.current) return;
            const dy = e.clientY - start.y;
            if (dy < -24) {
              swipeHandledRef.current = true;
              handleJump();
            } else if (dy > 24) {
              swipeHandledRef.current = true;
              handleDuck(true);
            }
          }}
          onPointerUp={() => {
            if (touchStartRef.current && !swipeHandledRef.current) {
              handleJump();
            }
            touchStartRef.current = null;
            swipeHandledRef.current = false;
          }}
        />

        <div className={showPrompt ? "prompt" : "prompt hidden"}>
          <div className="prompt-title">🦌 Rudolph Run</div>
          <div className="prompt-sub">
            Swipe ▲ / Space to jump • Swipe ▼ / ↓ to duck under robins, toy biplanes &amp; bauble
            comets!
          </div>
        </div>

        {death && (
          <div className="overlay-card">
            <div className="card-tag">{death.reason}</div>
            <div className="card-big gold">{death.finalDistance}m</div>
            <div className="card-sub">
              Best: {scores.best}m • Carrots: {runTreats} 🥕
            </div>
            <button
              className="primary-btn"
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleReset();
              }}
            >
              Run Again!
            </button>
          </div>
        )}

        {scoresOpen && (
          <ScoreModal
            title="🏆 Rudolph Run Records"
            ariaLabel="Rudolph Run Records"
            stats={[
              { label: "Best Run", value: `${scores.best}m`, gold: true },
              { label: "Total Carrots 🥕", value: String(scores.totalTreats) },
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
                  {r.score}m ({r.treats} 🥕)
                </strong>
              ),
            }))}
            emptyText="No runs yet — start sprinting!"
            onClose={() => setScoresOpen(false)}
            onReset={() => {
              const empty = resetRudolphRunScores();
              scoresRef.current = empty;
              setScores(empty);
            }}
          />
        )}
      </main>
    </div>
  );
}
