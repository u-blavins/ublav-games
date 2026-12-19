import { useCallback, useEffect, useRef, useState } from "react";
import { sound } from "../../shared/audio";
import { GameHud } from "../../shared/components/GameHud";
import {
  loadSmackScores,
  mergeMigratedSmackScores,
  resetSmackScores,
  saveSmackScores,
  type SmackScores,
} from "../../shared/storage";
import {
  createWorld,
  getDistanceMeters,
  MAX_TRIES,
  recordTryScore,
  resetTry,
  resizeWorld,
  startJump,
  stepWorld,
  swingBat,
} from "./engine";
import { renderWorld } from "./renderer";
import type { EngineEvent, TryResult, WorldState } from "./types";
import "./SmackTheGrinchGame.css";

function playEventSfx(events: EngineEvent[]): void {
  for (const ev of events) {
    if (ev === "jump") {
      sound.playTone(300, 620, 0.16, "triangle", 0.12);
    } else if (ev === "baubleBoom") {
      sound.playTone(240, 55, 0.24, "sawtooth", 0.24);
      sound.playTone(620, 1240, 0.14, "triangle", 0.16);
      setTimeout(() => sound.playTone(880, 1560, 0.12, "sine", 0.12), 45);
    } else if (ev === "bounce") {
      sound.playTone(220, 110, 0.1, "triangle", 0.14);
    } else if (ev === "plop") {
      sound.playTone(130, 50, 0.18, "sine", 0.16);
    }
  }
}

export function SmackTheGrinchGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<WorldState | null>(null);
  const dprRef = useRef(1);

  const [scores, setScores] = useState<SmackScores>(() => loadSmackScores());
  const scoresRef = useRef<SmackScores>(scores);
  scoresRef.current = scores;

  const [currentTry, setCurrentTry] = useState(1);
  const currentTryRef = useRef(1);
  currentTryRef.current = currentTry;

  const [sessionHits, setSessionHits] = useState<number[]>([]);
  const sessionHitsRef = useRef<number[]>([]);
  sessionHitsRef.current = sessionHits;

  const [distLabel, setDistLabel] = useState("0.0m");
  const lastDistLabelRef = useRef("0.0m");

  const [prompt, setPrompt] = useState({
    title: "Tap anywhere to jump!",
    sub: "Then tap again to swing the candy-cane bat!",
    visible: true,
  });
  const [result, setResult] = useState<TryResult | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [muted, setMuted] = useState(() => sound.isMuted());
  const [toast, setToast] = useState<string | null>(null);

  const modalOpenRef = useRef(modalOpen);
  modalOpenRef.current = modalOpen;

  // Cross-subdomain #migrate= import on mount
  useEffect(() => {
    const { scores: merged, imported } = mergeMigratedSmackScores(
      scoresRef.current,
      window.location.hash || ""
    );
    if (window.location.hash.startsWith("#migrate=")) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    if (imported) {
      saveSmackScores(merged);
      setScores(merged);
      if (merged.bestHit > 0) {
        setToast(`🏆 Scores imported! Best: ${merged.bestHit.toFixed(1)}m`);
        const timer = window.setTimeout(() => setToast(null), 4000);
        return () => window.clearTimeout(timer);
      }
    }
  }, []);

  const handleLanded = useCallback(() => {
    const world = worldRef.current;
    if (!world) return;

    const recorded = recordTryScore(
      scoresRef.current,
      world,
      sessionHitsRef.current,
      currentTryRef.current
    );
    saveSmackScores(recorded.scores);
    scoresRef.current = recorded.scores;
    sessionHitsRef.current = recorded.sessionHits;
    setScores(recorded.scores);
    setSessionHits(recorded.sessionHits);

    const formatted = `${recorded.result.dist.toFixed(1)}m`;
    lastDistLabelRef.current = formatted;
    setDistLabel(formatted);

    if (recorded.result.isNewBest) {
      [523, 659, 784, 1046].forEach((f, i) => {
        setTimeout(() => sound.playTone(f, f * 1.02, 0.16, "triangle", 0.14), i * 80);
      });
    }

    setResult(recorded.result);
    setPrompt({ title: "", sub: "", visible: false });
  }, []);

  const nextTryOrSummary = useCallback(() => {
    setResult(null);
    if (currentTryRef.current >= MAX_TRIES) {
      setShowSummary(true);
      setModalOpen(true);
      return;
    }
    const nextTry = currentTryRef.current + 1;
    currentTryRef.current = nextTry;
    setCurrentTry(nextTry);
    if (worldRef.current) {
      resetTry(worldRef.current);
    }
    lastDistLabelRef.current = "0.0m";
    setDistLabel("0.0m");
    setPrompt({
      title: "Tap anywhere to jump!",
      sub: "Then tap again to swing the candy-cane bat!",
      visible: true,
    });
  }, []);

  const startNewSession = useCallback(() => {
    setModalOpen(false);
    setShowSummary(false);
    currentTryRef.current = 1;
    sessionHitsRef.current = [];
    setCurrentTry(1);
    setSessionHits([]);
    setResult(null);
    if (worldRef.current) {
      resetTry(worldRef.current);
    }
    lastDistLabelRef.current = "0.0m";
    setDistLabel("0.0m");
    setPrompt({
      title: "Tap anywhere to jump!",
      sub: "Then tap again to swing the candy-cane bat!",
      visible: true,
    });
  }, []);

  const handleAction = useCallback(() => {
    if (modalOpenRef.current) return;
    const world = worldRef.current;
    if (!world) return;

    if (world.phase === "READY") {
      const events = startJump(world);
      playEventSfx(events);
      setPrompt({
        title: "TAP NOW TO SMACK!",
        sub: "Time the swing when the Grinch reaches bat height!",
        visible: true,
      });
    } else if (world.phase === "FALLING") {
      if (world.batter.swungThisTry) return;
      const outcome = swingBat(world);
      if (outcome.hit) {
        sound.playTone(170 + outcome.quality * 180, 65, 0.18, "sawtooth", 0.22);
        sound.playTone(420 + outcome.quality * 240, 220, 0.12, "square", 0.12);
        setPrompt({ title: "", sub: "", visible: false });
      } else {
        sound.playTone(180, 90, 0.14, "sine", 0.08);
        setPrompt({
          title: "Missed!",
          sub: "Swing right as the Grinch passes Santa's bat!",
          visible: true,
        });
      }
    } else if (world.phase === "LANDED") {
      nextTryOrSummary();
    }
  }, [nextTryOrSummary]);

  // Initialize canvas, resize observer, and RAF loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const syncSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      dprRef.current = dpr;
      const width = canvas.clientWidth || window.innerWidth;
      const height = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      if (!worldRef.current) {
        worldRef.current = createWorld(width, height);
      } else {
        resizeWorld(worldRef.current, width, height);
      }
    };

    syncSize();
    window.addEventListener("resize", syncSize);

    let rafId = 0;
    let lastTs = 0;

    const loop = (ts: number) => {
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      const world = worldRef.current;
      if (world) {
        const events = stepWorld(world, dt);
        if (events.length > 0) {
          playEventSfx(events);
          if (events.includes("landed")) {
            handleLanded();
          }
        }
        if (world.phase === "FALLING" || world.phase === "FLYING") {
          const nextLabel = `${getDistanceMeters(world).toFixed(1)}m`;
          if (nextLabel !== lastDistLabelRef.current) {
            lastDistLabelRef.current = nextLabel;
            setDistLabel(nextLabel);
          }
        }
        renderWorld(ctx, world, dprRef.current, scoresRef.current.bestHit);
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", syncSize);
    };
  }, [handleLanded]);

  // Keyboard controls (Space / Enter)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "Enter") {
        if (modalOpenRef.current) return;
        e.preventDefault();
        handleAction();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleAction]);

  const handleToggleSound = () => {
    setMuted(sound.toggleMute());
  };

  const handleOpenScores = () => {
    setShowSummary(false);
    setModalOpen(true);
  };

  const handleResetScores = () => {
    const empty = resetSmackScores();
    scoresRef.current = empty;
    setScores(empty);
    setShowSummary(false);
  };

  const sessionTotal = sessionHits.reduce((a, b) => a + b, 0);
  const sessionBest = sessionHits.length > 0 ? Math.max(...sessionHits) : 0;

  return (
    <div id="app" className="grinch-app">
      <GameHud
        emoji="🎄"
        title="Smack the Grinch"
        pills={[
          { label: "DIST", value: distLabel },
          { label: "BEST", value: `${scores.bestHit.toFixed(1)}m`, gold: true },
          { label: "TRY", value: `${Math.min(currentTry, MAX_TRIES)} / ${MAX_TRIES}` },
        ]}
        muted={muted}
        onToggleSound={handleToggleSound}
        onOpenScores={handleOpenScores}
      />

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}

      <main className="stage">
        <canvas
          ref={canvasRef}
          id="game"
          onPointerDown={(e) => {
            e.preventDefault();
            handleAction();
          }}
        />

        <div className={prompt.visible ? "prompt" : "prompt hidden"}>
          <div className="prompt-title">{prompt.title}</div>
          <div className="prompt-sub">{prompt.sub}</div>
        </div>

        {result && (
          <div className="result-banner">
            <div className="result-tag">{result.tag}</div>
            <div className="result-dist">{result.dist.toFixed(1)}m</div>
            <div className="result-meta">{result.meta}</div>
            <button
              className="primary-btn"
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                nextTryOrSummary();
              }}
            >
              {result.roundComplete ? "View Round Summary" : `Next Try (${currentTry + 1}/${MAX_TRIES})`}
            </button>
          </div>
        )}
      </main>

      {modalOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className="modal">
            <div className="modal-header">
              <h2 id="modal-title">🏆 High Scores</h2>
              <button
                className="close-btn"
                type="button"
                aria-label="Close"
                onClick={() => setModalOpen(false)}
              >
                ✕
              </button>
            </div>

            {showSummary && sessionHits.length > 0 && (
              <div className="session-summary">
                <div className="summary-row">
                  <span>5-Try Total</span>
                  <strong>{sessionTotal.toFixed(1)}m</strong>
                </div>
                <div className="summary-row">
                  <span>Best Hit This Round</span>
                  <strong>{sessionBest.toFixed(1)}m</strong>
                </div>
                <div className="summary-tries">
                  {sessionHits.map((h, i) => (
                    <span key={i} className="try-chip">
                      #{i + 1}: {h.toFixed(1)}m
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="stats-grid">
              <div className="stat-box">
                <div className="stat-label">All-Time Best Hit</div>
                <div className="stat-val gold">{scores.bestHit.toFixed(1)}m</div>
              </div>
              <div className="stat-box">
                <div className="stat-label">Best 5-Try Total</div>
                <div className="stat-val">{scores.bestTotal.toFixed(1)}m</div>
              </div>
            </div>

            <div className="board-section">
              <h3>Top 5 Hits (Saved in Browser)</h3>
              <ol className="score-list">
                {scores.topHits.length === 0 ? (
                  <li>
                    <span>No smacks yet — take a swing!</span>
                  </li>
                ) : (
                  scores.topHits.map((item, idx) => (
                    <li key={`${item.dist}-${item.date}-${idx}`}>
                      <strong>{item.dist.toFixed(1)}m</strong>
                      <span className="score-date">{item.date}</span>
                    </li>
                  ))
                )}
              </ol>
            </div>

            <div className="modal-actions">
              <button className="primary-btn" type="button" onClick={startNewSession}>
                Play 5-Try Round
              </button>
              <button className="danger-btn" type="button" onClick={handleResetScores}>
                Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
