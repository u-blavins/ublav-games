import { useCallback, useEffect, useRef, useState } from "react";
import { sound } from "../../shared/audio";
import { GameHud } from "../../shared/components/GameHud";
import { ScoreModal } from "../../shared/components/ScoreModal";
import { useGameCanvas } from "../../shared/hooks/useGameCanvas";
import {
  createJingleSleighWorld,
  flapJingleSleigh,
  getMedalForScore,
  loadJingleSleighScores,
  recordJingleSleighRun,
  resetJingleSleighScores,
  resetJingleSleighWorld,
  resizeJingleSleighWorld,
  saveJingleSleighScores,
  stepJingleSleighWorld,
} from "./engine";
import { renderJingleSleighWorld } from "./renderer";
import type {
  DeathInfo,
  JingleSleighEvent,
  JingleSleighScores,
  JingleSleighWorld,
} from "./types";
import "./JingleSleighGame.css";

function playJingleSleighSfx(events: JingleSleighEvent[]): void {
  for (const ev of events) {
    if (ev === "flap") {
      sound.playTone(460, 740, 0.09, "triangle", 0.11);
      sound.playTone(1320, 1680, 0.06, "sine", 0.045);
    } else if (ev === "score") {
      sound.playTone(784, 1046, 0.1, "sine", 0.12);
      setTimeout(() => sound.playTone(1046, 1318, 0.1, "sine", 0.09), 55);
    } else if (ev === "gift") {
      sound.playTone(880, 1320, 0.1, "triangle", 0.13);
      setTimeout(() => sound.playTone(1320, 1760, 0.12, "sine", 0.11), 60);
    } else if (ev === "crash") {
      sound.playTone(210, 52, 0.28, "sawtooth", 0.18);
      sound.playTone(120, 40, 0.22, "square", 0.12);
    }
  }
}

export function JingleSleighGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<JingleSleighWorld | null>(null);

  const [scores, setScores] = useState<JingleSleighScores>(() => loadJingleSleighScores());
  const scoresRef = useRef(scores);

  const [score, setScore] = useState(0);
  const lastScoreRef = useRef(0);
  const [runGifts, setRunGifts] = useState(0);
  const lastGiftsRef = useRef(0);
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
    resetJingleSleighWorld(world);
    lastScoreRef.current = 0;
    lastGiftsRef.current = 0;
    setScore(0);
    setRunGifts(0);
    setDeath(null);
    setShowPrompt(true);
    canvasRef.current?.focus({ preventScroll: true });
  }, []);

  const handleFlap = useCallback(() => {
    if (scoresOpenRef.current) return;
    const world = worldRef.current;
    if (!world) return;
    const result = flapJingleSleigh(world);
    if (result.reset) {
      lastScoreRef.current = 0;
      lastGiftsRef.current = 0;
      setScore(0);
      setRunGifts(0);
      setDeath(null);
      setShowPrompt(true);
      canvasRef.current?.focus({ preventScroll: true });
      return;
    }
    if (result.flapped) {
      setShowPrompt(false);
      playJingleSleighSfx(result.events);
    }
  }, []);

  const handleDeath = useCallback((info: DeathInfo) => {
    const world = worldRef.current;
    if (!world) return;
    const updated = recordJingleSleighRun(scoresRef.current, world.score, world.runGifts);
    saveJingleSleighScores(updated);
    scoresRef.current = updated;
    setScores(updated);
    setDeath(info);
  }, []);

  useGameCanvas(canvasRef, {
    onResize: (width, height) => {
      if (!worldRef.current) {
        worldRef.current = createJingleSleighWorld(width, height);
      } else {
        resizeJingleSleighWorld(worldRef.current, width, height);
      }
    },
    onFrame: (ctx, dt, dpr) => {
      const world = worldRef.current;
      if (!world) return;
      const result = stepJingleSleighWorld(world, dt);
      if (result.events.length > 0) {
        playJingleSleighSfx(result.events);
      }
      if (world.score !== lastScoreRef.current) {
        lastScoreRef.current = world.score;
        setScore(world.score);
      }
      if (world.runGifts !== lastGiftsRef.current) {
        lastGiftsRef.current = world.runGifts;
        setRunGifts(world.runGifts);
      }
      if (result.death) {
        handleDeath(result.death);
      }
      renderJingleSleighWorld(ctx, world, dpr);
    },
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.key === " " || e.code === "ArrowUp" || e.code === "KeyW") {
        if (e.repeat) return;
        e.preventDefault();
        handleFlap();
      } else if (
        worldRef.current?.phase === "DEAD" &&
        worldRef.current.deadLockTimer <= 0 &&
        e.code === "Enter"
      ) {
        e.preventDefault();
        handleReset();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleFlap, handleReset]);

  const medal = getMedalForScore(score);

  return (
    <div id="app" className="game-app jingle-sleigh-app">
      <GameHud
        pills={[
          { label: "SCORE", value: String(score) },
          { label: "BEST", value: String(scores.best), gold: true },
          { label: "🎁", value: String(runGifts) },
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
            handleFlap();
          }}
        />

        <div className={showPrompt ? "prompt" : "prompt hidden"}>
          <div className="prompt-title">🛷 Jingle Sleigh</div>
          <div className="prompt-sub">
            Tap or press Space to fly Santa&apos;s sleigh past chimneys &amp; candy-cane towers!
          </div>
        </div>

        {death && (
          <div className="overlay-card">
            <div className="card-medal">{medal}</div>
            <div className="card-tag">{death.reason}</div>
            <div className="card-big gold">{score}</div>
            <div className="card-sub">
              Best: {scores.best} • Gifts: {runGifts} 🎁
            </div>
            <button className="primary-btn" type="button" onClick={handleReset}>
              Fly Again!
            </button>
          </div>
        )}

        {scoresOpen && (
          <ScoreModal
            title="🏆 Jingle Sleigh Scores"
            ariaLabel="Jingle Sleigh Scores"
            stats={[
              { label: "Best Flight", value: String(scores.best), gold: true },
              { label: "Total Gifts 🎁", value: String(scores.totalGifts) },
            ]}
            listHeading="Top 5 Flights (Saved in Browser)"
            entries={scores.top.map((r, i) => ({
              key: `${r.score}-${r.date}-${i}`,
              left: (
                <span>
                  #{i + 1} — {r.date}
                </span>
              ),
              right: (
                <strong>
                  {r.score} ({r.gifts} 🎁)
                </strong>
              ),
            }))}
            emptyText="No flights yet — take off!"
            onClose={() => setScoresOpen(false)}
            onReset={() => {
              const empty = resetJingleSleighScores();
              scoresRef.current = empty;
              setScores(empty);
            }}
          />
        )}
      </main>
    </div>
  );
}
