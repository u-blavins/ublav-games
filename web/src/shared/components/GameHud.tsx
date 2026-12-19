import { Link } from "react-router-dom";

export interface HudPill {
  label: string;
  value: string;
  gold?: boolean;
}

interface GameHudProps {
  emoji: string;
  title: string;
  pills: HudPill[];
  muted: boolean;
  onToggleSound: () => void;
  onOpenScores: () => void;
}

export function GameHud({
  emoji,
  title,
  pills,
  muted,
  onToggleSound,
  onOpenScores,
}: GameHudProps) {
  return (
    <header className="hud">
      <div className="hud-left">
        <Link to="/" className="back-btn" aria-label="Back to ublav Games" title="Back to ublav Games">
          ← Games
        </Link>
        <div className="brand">
          <span className="badge">{emoji}</span>
          <h1>{title}</h1>
        </div>
        <div className="pills">
          {pills.map((pill) => (
            <div key={pill.label} className="pill">
              <span className="label">{pill.label}</span>
              <span className={pill.gold ? "val gold" : "val"}>{pill.value}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="hud-right">
        <button
          className="icon-btn"
          type="button"
          aria-label="Toggle sound"
          title="Toggle sound"
          onClick={onToggleSound}
        >
          {muted ? "🔇" : "🔊"}
        </button>
        <button
          className="icon-btn"
          type="button"
          aria-label="Leaderboard"
          title="Scores"
          onClick={onOpenScores}
        >
          🏆
        </button>
      </div>
    </header>
  );
}
