import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { sound } from "../../shared/audio";
import { GameHud } from "../../shared/components/GameHud";
import { ScoreModal } from "../../shared/components/ScoreModal";
import { useGameCanvas } from "../../shared/hooks/useGameCanvas";
import {
  loadElfSlingScores,
  resetElfSlingScores,
  saveElfSlingScores,
  type ElfSlingScores,
} from "../../shared/storage";
import {
  createElfSlingWorld,
  createPlayers,
  ELF_PALETTE,
  getElfDistanceMeters,
  getSwingEnergy,
  isReleaseSweetSpot,
  MAX_TIME,
  prepareTurnState,
  rankPlayers,
  recordElfSlingTurn,
  releaseElf,
  resizeElfSlingWorld,
  stepElfSlingWorld,
} from "./engine";
import { renderElfSlingWorld } from "./renderer";
import type { ElfPlayer, ElfSlingEvent, ElfSlingPhase, ElfSlingWorld, TurnResult } from "./types";
import "./ElfSlingGame.css";

function playElfSfx(events: ElfSlingEvent[]): void {
  for (const ev of events) {
    if (ev === "whoosh") {
      sound.playTone(260, 420, 0.1, "triangle", 0.06);
    } else if (ev === "release") {
      sound.playTone(420, 880, 0.2, "triangle", 0.16);
    } else if (ev === "bounce") {
      sound.playTone(210, 100, 0.1, "triangle", 0.13);
    } else if (ev === "plop") {
      sound.playTone(140, 55, 0.18, "sine", 0.16);
    }
  }
}

function playFanfare(): void {
  [523, 659, 784, 1046].forEach((f, i) => {
    setTimeout(() => sound.playTone(f, f * 1.02, 0.16, "triangle", 0.14), i * 85);
  });
}

export function ElfSlingGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<ElfSlingWorld | null>(null);

  const [scores, setScores] = useState<ElfSlingScores>(() => loadElfSlingScores());
  const scoresRef = useRef(scores);

  const [phase, setPhase] = useState<ElfSlingPhase>("SETUP");
  const phaseRef = useRef<ElfSlingPhase>("SETUP");

  const [humanCount, setHumanCount] = useState(4);
  const [customNames, setCustomNames] = useState<string[]>(() =>
    ELF_PALETTE.map((p) => p.defaultName)
  );
  const [players, setPlayers] = useState<ElfPlayer[]>(() => createPlayers(4));
  const playersRef = useRef(players);

  const [activeIndex, setActiveIndex] = useState(0);
  const activeIndexRef = useRef(0);

  useEffect(() => {
    scoresRef.current = scores;
  }, [scores]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    playersRef.current = players;
  }, [players]);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  const [distLabel, setDistLabel] = useState("0.0m");
  const lastDistRef = useRef("0.0m");
  const [timerLabel, setTimerLabel] = useState(`${MAX_TIME.toFixed(1)}s`);
  const lastTimerRef = useRef(`${MAX_TIME.toFixed(1)}s`);

  const [powerPct, setPowerPct] = useState(0);
  const [sweetSpot, setSweetSpot] = useState(false);
  const [rhythmHint, setRhythmHint] = useState("Building speed...");
  const [turnResult, setTurnResult] = useState<TurnResult | null>(null);
  const [scoresOpen, setScoresOpen] = useState(false);
  const [muted, setMuted] = useState(() => sound.isMuted());

  const cpuTimerRef = useRef<number | null>(null);

  const clearCpuTimer = useCallback(() => {
    if (cpuTimerRef.current !== null) {
      window.clearTimeout(cpuTimerRef.current);
      cpuTimerRef.current = null;
    }
  }, []);

  const beginSwing = useCallback(() => {
    clearCpuTimer();
    const world = worldRef.current;
    if (!world) return;
    world.phase = "SWINGING";
    phaseRef.current = "SWINGING";
    setPhase("SWINGING");
  }, [clearCpuTimer]);

  const setupTurn = useCallback(
    (idx: number, currentPlayers: ElfPlayer[]) => {
      clearCpuTimer();
      const player = currentPlayers[idx];
      if (!player) return;
      const world = worldRef.current;
      if (world) {
        prepareTurnState(world, player.isCpu);
      }
      activeIndexRef.current = idx;
      setActiveIndex(idx);
      phaseRef.current = "TURN_WAIT";
      setPhase("TURN_WAIT");
      setTurnResult(null);

      lastDistRef.current = "0.0m";
      setDistLabel("0.0m");
      const initTimer = `${MAX_TIME.toFixed(1)}s`;
      lastTimerRef.current = initTimer;
      setTimerLabel(initTimer);
      setPowerPct(0);
      setSweetSpot(false);
      setRhythmHint("Building speed...");

      if (player.isCpu) {
        cpuTimerRef.current = window.setTimeout(() => {
          if (phaseRef.current === "TURN_WAIT") {
            beginSwing();
          }
        }, 900);
      }
    },
    [beginSwing, clearCpuTimer]
  );

  const startMatch = useCallback(() => {
    const nextPlayers = createPlayers(humanCount, customNames);
    playersRef.current = nextPlayers;
    setPlayers(nextPlayers);
    if (worldRef.current) {
      worldRef.current.flags = [];
    }
    setupTurn(0, nextPlayers);
  }, [customNames, humanCount, setupTurn]);

  const handleRelease = useCallback(() => {
    const world = worldRef.current;
    if (!world || world.phase !== "SWINGING") return;
    const events = releaseElf(world);
    playElfSfx(events);
    phaseRef.current = "FLYING";
    setPhase("FLYING");
  }, []);

  const handleTurnLanded = useCallback(() => {
    const world = worldRef.current;
    const player = playersRef.current[activeIndexRef.current];
    if (!world || !player) return;

    const recorded = recordElfSlingTurn(scoresRef.current, player, world);
    world.flags.push(recorded.flag);

    const updatedPlayers = playersRef.current.map((p, idx) =>
      idx === activeIndexRef.current ? { ...p, dist: recorded.dist } : p
    );
    playersRef.current = updatedPlayers;
    setPlayers(updatedPlayers);

    if (!player.isCpu && recorded.dist > 0) {
      saveElfSlingScores(recorded.scores);
      scoresRef.current = recorded.scores;
      setScores(recorded.scores);
    }

    const formattedDist = `${recorded.dist.toFixed(1)}m`;
    lastDistRef.current = formattedDist;
    setDistLabel(formattedDist);

    if (recorded.result.isRecord || recorded.result.clearedTree) {
      playFanfare();
    }

    phaseRef.current = "LANDED";
    setPhase("LANDED");
    setTurnResult(recorded.result);
  }, []);

  const advanceTurn = useCallback(() => {
    setTurnResult(null);
    const nextIdx = activeIndexRef.current + 1;
    if (nextIdx >= playersRef.current.length) {
      if (worldRef.current) {
        worldRef.current.phase = "PODIUM";
      }
      phaseRef.current = "PODIUM";
      setPhase("PODIUM");
      playFanfare();
      return;
    }
    setupTurn(nextIdx, playersRef.current);
  }, [setupTurn]);

  const handleRematch = useCallback(() => {
    const resetPlayers = playersRef.current.map((p) => ({ ...p, dist: 0 }));
    playersRef.current = resetPlayers;
    setPlayers(resetPlayers);
    if (worldRef.current) {
      worldRef.current.flags = [];
    }
    setupTurn(0, resetPlayers);
  }, [setupTurn]);

  const handleChangePlayers = useCallback(() => {
    clearCpuTimer();
    if (worldRef.current) {
      worldRef.current.phase = "SETUP";
    }
    phaseRef.current = "SETUP";
    setPhase("SETUP");
  }, [clearCpuTimer]);

  useEffect(() => clearCpuTimer, [clearCpuTimer]);

  useGameCanvas(canvasRef, {
    onResize: (width, height) => {
      if (!worldRef.current) {
        worldRef.current = createElfSlingWorld(width, height);
      } else {
        resizeElfSlingWorld(worldRef.current, width, height);
      }
    },
    onFrame: (ctx, dt, dpr) => {
      const world = worldRef.current;
      if (!world) return;
      const activePlayer = playersRef.current[activeIndexRef.current];
      const events = stepElfSlingWorld(world, dt, Boolean(activePlayer?.isCpu));
      if (events.length > 0) {
        playElfSfx(events);
        if (events.includes("release") && phaseRef.current === "SWINGING") {
          phaseRef.current = "FLYING";
          setPhase("FLYING");
        }
        if (events.includes("landed")) {
          handleTurnLanded();
        }
      }

      if (world.phase === "SWINGING") {
        const nextTimer = `${world.timeLeft.toFixed(1)}s`;
        if (nextTimer !== lastTimerRef.current) {
          lastTimerRef.current = nextTimer;
          setTimerLabel(nextTimer);
        }
        const energy = getSwingEnergy(world);
        setPowerPct(Math.round(energy * 100));
        const sweet = isReleaseSweetSpot(world);
        setSweetSpot(sweet);
        setRhythmHint(
          sweet
            ? "RELEASE NOW!"
            : energy > 0.85
              ? "Max power — wait for upswing!"
              : "Building speed..."
        );
      } else if (world.phase === "FLYING") {
        const nextDist = `${getElfDistanceMeters(world).toFixed(1)}m`;
        if (nextDist !== lastDistRef.current) {
          lastDistRef.current = nextDist;
          setDistLabel(nextDist);
        }
      }

      renderElfSlingWorld(ctx, world, dpr, activePlayer);
    },
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const activePlayer = playersRef.current[activeIndexRef.current];
      if (
        phaseRef.current === "SWINGING" &&
        !activePlayer?.isCpu &&
        (e.code === "Space" || e.code === "Enter" || e.code === "ArrowUp")
      ) {
        e.preventDefault();
        handleRelease();
      } else if (
        phaseRef.current === "TURN_WAIT" &&
        !activePlayer?.isCpu &&
        (e.code === "Space" || e.code === "Enter")
      ) {
        e.preventDefault();
        beginSwing();
      } else if (phaseRef.current === "LANDED" && (e.code === "Space" || e.code === "Enter")) {
        e.preventDefault();
        advanceTurn();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [advanceTurn, beginSwing, handleRelease]);

  const activePlayer = players[activeIndex] ?? players[0];
  const ranked = rankPlayers(players);
  const medals = ["🥇", "🥈", "🥉", "4th"];

  return (
    <div id="app" className="game-app elf-sling-app">
      <GameHud
        leftExtra={
          <div className="turn-badge">
            <span className="turn-dot" style={{ background: activePlayer.color }} />
            <span>{activePlayer.name}</span>
          </div>
        }
        pills={[
          { label: "DIST", value: distLabel },
          { label: "TIME", value: timerLabel },
          { label: "BEST", value: `${scores.best.toFixed(1)}m`, gold: true },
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
            if (phase === "SWINGING" && !activePlayer.isCpu) {
              e.preventDefault();
              handleRelease();
            }
          }}
        />

        {phase === "SWINGING" && !activePlayer.isCpu && (
          <div className="controls">
            <div className="meter-wrap">
              <span className="meter-label">SWING POWER</span>
              <div className="meter-track">
                <div className="meter-fill" style={{ width: `${powerPct}%` }} />
              </div>
              <span className="rhythm-hint">{rhythmHint}</span>
            </div>
            <div className="btn-row">
              <button
                className={sweetSpot ? "ctrl-btn release-btn sweet" : "ctrl-btn release-btn"}
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleRelease();
                }}
              >
                <span className="ctrl-main">🚀 RELEASE!</span>
                <span className="ctrl-sub">Tap anywhere or press Space on the upswing</span>
              </button>
            </div>
          </div>
        )}

        {phase === "TURN_WAIT" && (
          <div className="overlay-card">
            <div className="card-tag">
              {activePlayer.isCpu ? `TURN ${activeIndex + 1} OF 4 • CPU` : `TURN ${activeIndex + 1} OF 4`}
            </div>
            <div className="card-title">{activePlayer.name}</div>
            <div className="card-sub">
              {activePlayer.isCpu
                ? "CPU Elf is stepping up to the rope..."
                : humanCount > 1
                  ? "Pass the phone & tap when ready!"
                  : "Wait for max swing power, then release on the upswing!"}
            </div>
            {!activePlayer.isCpu && (
              <button className="primary-btn" type="button" onClick={beginSwing}>
                Grab the Rope!
              </button>
            )}
          </div>
        )}

        {phase === "LANDED" && turnResult && (
          <div className="overlay-card">
            <div className="card-tag">{turnResult.tag}</div>
            <div className="card-big gold">{turnResult.dist.toFixed(1)}m</div>
            <div className="card-sub">{turnResult.meta}</div>
            <button className="primary-btn" type="button" onClick={advanceTurn}>
              {activeIndex >= players.length - 1
                ? "See Final Podium 🏆"
                : `Next: ${players[activeIndex + 1].name}`}
            </button>
          </div>
        )}

        {phase === "SETUP" && (
          <div className="modal-backdrop">
            <div className="modal">
              <div className="modal-header">
                <h2>🧝 Elf Sling</h2>
                <Link to="/" className="close-btn link-btn" aria-label="Back to Games">
                  ✕
                </Link>
              </div>
              <p className="modal-desc">
                4 elves take turns swinging on a North Pole rope! Your elf automatically builds
                speed — time your <strong>Release</strong> on the forward upswing to clear the
                150m Christmas Tree and launch as far as you can.
              </p>

              <div className="setup-section">
                <label className="setup-label">Human Players (rest filled by CPU Elves)</label>
                <div className="count-row">
                  {[1, 2, 3, 4].map((count) => (
                    <button
                      key={count}
                      type="button"
                      className={humanCount === count ? "count-btn active" : "count-btn"}
                      onClick={() => setHumanCount(count)}
                    >
                      {count}P
                    </button>
                  ))}
                </div>
              </div>

              <div className="player-inputs">
                {ELF_PALETTE.map((p, i) => {
                  const isCpu = i >= humanCount;
                  return (
                    <div key={p.defaultName} className="player-row">
                      <span className="turn-dot" style={{ background: p.color }} />
                      <input
                        type="text"
                        maxLength={12}
                        aria-label={`Player ${i + 1} name`}
                        value={isCpu ? `${p.defaultName} (CPU)` : customNames[i]}
                        disabled={isCpu}
                        onChange={(e) => {
                          const next = [...customNames];
                          next[i] = e.target.value;
                          setCustomNames(next);
                        }}
                      />
                    </div>
                  );
                })}
              </div>

              <button className="primary-btn" type="button" onClick={startMatch}>
                Start 4-Elf Match!
              </button>
            </div>
          </div>
        )}

        {phase === "PODIUM" && (
          <div className="modal-backdrop">
            <div className="modal">
              <div className="modal-header">
                <h2>🏆 Match Podium</h2>
              </div>
              <ol className="podium-list">
                {ranked.map((p, idx) => (
                  <li key={`${p.name}-${idx}`} className={idx === 0 ? "podium-item winner" : "podium-item"}>
                    <span className="podium-left">
                      <span>{medals[idx]}</span>
                      <span className="turn-dot" style={{ background: p.color }} />
                      <span>{p.name}</span>
                    </span>
                    <strong>{p.dist.toFixed(1)}m</strong>
                  </li>
                ))}
              </ol>
              <div className="modal-actions">
                <button className="primary-btn" type="button" onClick={handleRematch}>
                  Play Again
                </button>
                <button className="secondary-btn" type="button" onClick={handleChangePlayers}>
                  Players
                </button>
              </div>
            </div>
          </div>
        )}

        {scoresOpen && (
          <ScoreModal
            title="🏆 Elf Sling Records"
            ariaLabel="Elf Sling Records"
            stats={[{ label: "All-Time Record", value: `${scores.best.toFixed(1)}m`, gold: true }]}
            listHeading="Top 5 Flights (Saved in Browser)"
            entries={scores.top.map((item, i) => ({
              key: `${item.name}-${item.dist}-${i}`,
              left: (
                <span>
                  #{i + 1} {item.name}
                </span>
              ),
              right: <strong>{item.dist.toFixed(1)}m</strong>,
            }))}
            emptyText="No flights yet — grab the rope!"
            onClose={() => setScoresOpen(false)}
            onReset={() => {
              const empty = resetElfSlingScores();
              scoresRef.current = empty;
              setScores(empty);
            }}
          />
        )}
      </main>
    </div>
  );
}
