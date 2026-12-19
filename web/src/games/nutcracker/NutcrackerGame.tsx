import { useCallback, useEffect, useRef, useState } from "react";
import { sound } from "../../shared/audio";
import { GameHud } from "../../shared/components/GameHud";
import { ScoreModal } from "../../shared/components/ScoreModal";
import { useGameCanvas } from "../../shared/hooks/useGameCanvas";
import { readJsonStorage, STORAGE_KEYS, writeJsonStorage } from "../../shared/storage";
import {
  advanceBestLevel,
  buildLevel,
  createWorld,
  EMPTY_NUTCRACKER_SCORES,
  recordRunEnd,
  releaseSlingshot,
  skipSettleWait,
  SLING_X,
  SLING_Y,
  standingCount,
  stepWorld,
  targetCountForLevel,
  updatePull,
} from "./engine";
import {
  computeViewport,
  renderWorld,
  screenToWorld,
  type ViewportTransform,
} from "./renderer";
import type { GamePhase, NutcrackerEvent, NutcrackerScores, WorldState } from "./types";
import "./NutcrackerGame.css";

function loadNutcrackerScores(): NutcrackerScores {
  const parsed = readJsonStorage<Partial<NutcrackerScores>>(
    STORAGE_KEYS.nutcracker,
    EMPTY_NUTCRACKER_SCORES
  );
  return {
    bestLevel: Math.max(1, Number(parsed.bestLevel) || 1),
    totalToppled: Math.max(0, Number(parsed.totalToppled) || 0),
    top: Array.isArray(parsed.top)
      ? parsed.top
          .map((item) => ({
            level: Math.max(1, Number(item?.level) || 1),
            toppled: Math.max(0, Number(item?.toppled) || 0),
            date: String(item?.date ?? ""),
          }))
          .filter((item) => Number.isFinite(item.level))
      : [],
  };
}

function saveNutcrackerScores(scores: NutcrackerScores): void {
  writeJsonStorage(STORAGE_KEYS.nutcracker, scores);
}

function playEventSfx(events: NutcrackerEvent[]): void {
  for (const ev of events) {
    if (ev === "launch") {
      sound.playTone(220, 540, 0.16, "triangle", 0.14);
    } else if (ev === "hitWood") {
      sound.playTone(190, 95, 0.09, "square", 0.09);
    } else if (ev === "hitStone") {
      sound.playTone(520, 310, 0.08, "triangle", 0.11);
    } else if (ev === "crack") {
      sound.playTone(520, 260, 0.12, "triangle", 0.14);
      window.setTimeout(() => sound.playTone(780, 1180, 0.1, "sine", 0.1), 40);
    } else if (ev === "win") {
      [523, 659, 784, 1046].forEach((f, i) => {
        window.setTimeout(() => sound.playTone(f, f * 1.02, 0.16, "triangle", 0.13), i * 85);
      });
    } else if (ev === "fail") {
      sound.playTone(300, 140, 0.24, "sawtooth", 0.13);
      window.setTimeout(() => sound.playTone(160, 85, 0.28, "sine", 0.14), 140);
    }
  }
}

export function NutcrackerGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<WorldState | null>(null);
  const vpRef = useRef<ViewportTransform>(computeViewport(1000, 540));

  const [scores, setScores] = useState<NutcrackerScores>(() => loadNutcrackerScores());
  const scoresRef = useRef<NutcrackerScores>(scores);

  const initialLevel = Math.max(1, scores.bestLevel);
  const [hudState, setHudState] = useState<{
    level: number;
    standing: number;
    total: number;
    ammoLeft: number;
    phase: GamePhase;
    runToppled: number;
  }>(() => ({
    level: initialLevel,
    standing: targetCountForLevel(initialLevel),
    total: targetCountForLevel(initialLevel),
    ammoLeft: 3,
    phase: "AIM",
    runToppled: 0,
  }));

  const [aimHintVisible, setAimHintVisible] = useState(initialLevel === 1);
  const [isPortraitLocked, setIsPortraitLocked] = useState(false);
  const portraitLockedRef = useRef(false);

  const [levelsOpen, setLevelsOpen] = useState(false);
  const [scoresOpen, setScoresOpen] = useState(false);
  const modalOpenRef = useRef(false);

  const [muted, setMuted] = useState(() => sound.isMuted());

  useEffect(() => {
    scoresRef.current = scores;
  }, [scores]);

  useEffect(() => {
    portraitLockedRef.current = isPortraitLocked;
  }, [isPortraitLocked]);

  useEffect(() => {
    modalOpenRef.current = levelsOpen || scoresOpen;
  }, [levelsOpen, scoresOpen]);

  const syncHudFromWorld = useCallback((world: WorldState) => {
    const nextStanding = standingCount(world);
    setHudState((prev) => {
      if (
        prev.level === world.level &&
        prev.standing === nextStanding &&
        prev.total === world.totalLevelNutcrackers &&
        prev.ammoLeft === world.ammoLeft &&
        prev.phase === world.phase &&
        prev.runToppled === world.runToppled
      ) {
        return prev;
      }
      return {
        level: world.level,
        standing: nextStanding,
        total: world.totalLevelNutcrackers,
        ammoLeft: world.ammoLeft,
        phase: world.phase,
        runToppled: world.runToppled,
      };
    });
  }, []);

  const loadLevelInWorld = useCallback(
    (lv: number) => {
      const world = worldRef.current;
      if (!world) return;
      buildLevel(world, lv);
      setAimHintVisible(lv === 1);
      syncHudFromWorld(world);
    },
    [syncHudFromWorld]
  );

  const checkOrientation = useCallback(() => {
    const locked = window.innerWidth < window.innerHeight && window.innerWidth < 768;
    if (locked && worldRef.current) {
      worldRef.current.dragging = false;
    }
    setIsPortraitLocked(locked);
  }, []);

  useEffect(() => {
    window.addEventListener("orientationchange", checkOrientation);
    return () => window.removeEventListener("orientationchange", checkOrientation);
  }, [checkOrientation]);

  useGameCanvas(canvasRef, {
    onResize: (width, height) => {
      if (!worldRef.current) {
        worldRef.current = createWorld(Math.max(1, scoresRef.current.bestLevel));
        syncHudFromWorld(worldRef.current);
      }
      vpRef.current = computeViewport(width, height);
      checkOrientation();
    },
    onFrame: (ctx, dt, dpr) => {
      const world = worldRef.current;
      if (!world) return;
      if (!portraitLockedRef.current) {
        const prevPhase = world.phase;
        const events = stepWorld(world, dt);
        if (events.length > 0) {
          playEventSfx(events);
        }
        if (prevPhase !== "GAME_OVER" && world.phase === "GAME_OVER") {
          const updated = recordRunEnd(scoresRef.current, world.level, world.runToppled);
          scoresRef.current = updated;
          saveNutcrackerScores(updated);
          setScores(updated);
        }
        syncHudFromWorld(world);
      }
      renderWorld(ctx, world, vpRef.current, dpr);
    },
  });

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const world = worldRef.current;
      const canvas = canvasRef.current;
      if (!world || !canvas || !world.dragging) return;
      const pt = screenToWorld(e.clientX, e.clientY, canvas.getBoundingClientRect(), vpRef.current);
      updatePull(world, pt.x, pt.y);
    };

    const onPointerUp = () => {
      const world = worldRef.current;
      if (!world || !world.dragging) return;
      const events = releaseSlingshot(world);
      if (events.length > 0) {
        playEventSfx(events);
      }
      syncHudFromWorld(world);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [syncHudFromWorld]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (portraitLockedRef.current || modalOpenRef.current) return;
    const world = worldRef.current;
    const canvas = canvasRef.current;
    if (!world || !canvas) return;
    e.preventDefault();

    if (world.phase === "FLYING" || world.phase === "SETTLING") {
      skipSettleWait(world);
      return;
    }

    if (world.phase !== "AIM" || world.ammoLeft <= 0) return;

    const pt = screenToWorld(e.clientX, e.clientY, canvas.getBoundingClientRect(), vpRef.current);
    if (Math.hypot(pt.x - SLING_X, pt.y - SLING_Y) < 95) {
      world.dragging = true;
      setAimHintVisible(false);
      updatePull(world, pt.x, pt.y);
    }
  };

  const handleNextLevel = () => {
    const world = worldRef.current;
    if (!world) return;
    const nextLv = world.level + 1;
    const updated = advanceBestLevel(scoresRef.current, nextLv);
    if (updated !== scoresRef.current) {
      scoresRef.current = updated;
      saveNutcrackerScores(updated);
      setScores(updated);
    }
    loadLevelInWorld(nextLv);
  };

  const handleRetry = () => {
    const world = worldRef.current;
    if (!world) return;
    loadLevelInWorld(world.level);
  };

  const handleSelectLevel = (chosen: number) => {
    setLevelsOpen(false);
    loadLevelInWorld(chosen);
  };

  const maxUnlocked = Math.max(1, scores.bestLevel, hudState.level);
  const nextLevelCount = targetCountForLevel(hudState.level + 1);

  return (
    <div id="app" className="game-app nutcracker-app">
      <GameHud
        pills={[
          { id: "hud-level", label: "LEVEL", value: String(hudState.level), gold: true },
          { id: "hud-left", label: "LEFT", value: `${hudState.standing} / ${hudState.total}` },
          {
            id: "hud-ammo",
            label: "BAUBLES",
            value: hudState.ammoLeft > 0 ? "🔴".repeat(hudState.ammoLeft) : "—",
          },
          { id: "hud-best", label: "BEST", value: `Lv ${scores.bestLevel}`, gold: true },
        ]}
        rightExtra={
          <button
            id="btn-levels"
            className="icon-btn"
            type="button"
            aria-label="Select Level"
            title="Select Level"
            onClick={() => setLevelsOpen(true)}
          >
            📋
          </button>
        }
        muted={muted}
        onToggleSound={() => setMuted(sound.toggleMute())}
        onOpenScores={() => setScoresOpen(true)}
      />

      <main className="stage">
        <canvas
          ref={canvasRef}
          id="game"
          tabIndex={0}
          onPointerDown={handleCanvasPointerDown}
        />

        <div id="aim-hint" className={aimHintVisible ? "prompt" : "prompt hidden"}>
          <div className="prompt-title">🪖 Nutcracker</div>
          <div className="prompt-sub">
            Drag back on the bauble &amp; release to topple all Nutcrackers!
          </div>
        </div>

        <div
          id="rotate-banner"
          className={isPortraitLocked ? "rotate-banner" : "rotate-banner hidden"}
          role="status"
        >
          <div className="rotate-icon">📱↻</div>
          <div className="rotate-title">Rotate to Landscape to Play</div>
          <div className="rotate-sub">
            Turn your phone sideways to aim the slingshot and see the full Nutcracker fortress!
          </div>
        </div>

        <div
          id="level-card"
          className={hudState.phase === "LEVEL_CLEAR" ? "overlay-card" : "overlay-card hidden"}
        >
          <div className="card-tag green">✨ LEVEL CLEARED!</div>
          <div id="lc-title" className="card-big gold">
            Level {hudState.level} Clear!
          </div>
          <div id="lc-meta" className="card-sub">
            Next: Level {hudState.level + 1} ({nextLevelCount} Nutcrackers)
          </div>
          <button
            id="btn-next-level"
            className="primary-btn"
            type="button"
            onClick={handleNextLevel}
          >
            Next Level →
          </button>
        </div>

        <div
          id="gameover-card"
          className={hudState.phase === "GAME_OVER" ? "overlay-card" : "overlay-card hidden"}
        >
          <div className="card-tag">🎄 OUT OF BAUBLES!</div>
          <div id="go-level" className="card-big gold">
            Level {hudState.level}
          </div>
          <div id="go-meta" className="card-sub">
            Best: Level {scores.bestLevel} • Toppled: {hudState.runToppled} 🪖
          </div>
          <div className="card-actions">
            <button
              id="btn-retry"
              className="primary-btn"
              type="button"
              onClick={handleRetry}
            >
              Retry Level {hudState.level}
            </button>
            <button
              id="btn-go-levels"
              className="secondary-btn"
              type="button"
              onClick={() => setLevelsOpen(true)}
            >
              Choose Level
            </button>
          </div>
        </div>

        {levelsOpen && (
          <div
            id="levels-overlay"
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Select Level"
            onClick={(e) => {
              if (e.target === e.currentTarget) setLevelsOpen(false);
            }}
          >
            <div className="modal">
              <div className="modal-header">
                <h2>📋 Select Level</h2>
                <button
                  id="btn-close-levels"
                  className="close-btn"
                  type="button"
                  aria-label="Close"
                  onClick={() => setLevelsOpen(false)}
                >
                  ✕
                </button>
              </div>
              <p className="modal-note">
                Pick any unlocked level to play or continue where you left off.
              </p>
              <div id="levels-grid" className="levels-grid">
                {Array.from({ length: maxUnlocked }, (_, idx) => {
                  const lv = idx + 1;
                  const count = targetCountForLevel(lv);
                  const isCur = lv === hudState.level;
                  return (
                    <button
                      key={lv}
                      type="button"
                      className={`level-tile${isCur ? " current" : ""}`}
                      data-lv={lv}
                      onClick={() => handleSelectLevel(lv)}
                    >
                      Lv {lv}
                      <small>{count} 🪖</small>
                    </button>
                  );
                })}
              </div>
              <div className="modal-actions">
                <button
                  id="btn-levels-ok"
                  className="primary-btn"
                  type="button"
                  onClick={() => setLevelsOpen(false)}
                >
                  Back to Game
                </button>
                <button
                  id="btn-restart-lv1"
                  className="secondary-btn"
                  type="button"
                  onClick={() => handleSelectLevel(1)}
                >
                  Level 1
                </button>
              </div>
            </div>
          </div>
        )}

        {scoresOpen && (
          <ScoreModal
            title="🏆 Nutcracker Records"
            ariaLabel="Nutcracker Records"
            stats={[
              { id: "stat-best", label: "Highest Level", value: `Lv ${scores.bestLevel}`, gold: true },
              { id: "stat-toppled", label: "Total Toppled 🪖", value: String(scores.totalToppled) },
            ]}
            listHeading="Top 5 Runs (Saved in Browser)"
            entries={scores.top.map((r, i) => ({
              key: `${r.level}-${r.toppled}-${r.date}-${i}`,
              left: (
                <span>
                  #{i + 1} — {r.date}
                </span>
              ),
              right: (
                <strong>
                  Level {r.level} ({r.toppled} 🪖)
                </strong>
              ),
            }))}
            emptyText="No runs yet — pull back the slingshot!"
            onClose={() => setScoresOpen(false)}
            onReset={() => {
              const empty: NutcrackerScores = { ...EMPTY_NUTCRACKER_SCORES, top: [] };
              scoresRef.current = empty;
              saveNutcrackerScores(empty);
              setScores(empty);
            }}
          />
        )}
      </main>
    </div>
  );
}
