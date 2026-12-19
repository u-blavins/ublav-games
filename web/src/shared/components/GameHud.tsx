import type { ReactNode } from "react";
import { Link } from "react-router-dom";

export interface HudPill {
  id?: string;
  label: string;
  value: string;
  gold?: boolean;
}

interface GameHudProps {
  emoji?: string;
  title?: string;
  leftExtra?: ReactNode;
  rightExtra?: ReactNode;
  pills: HudPill[];
  muted: boolean;
  onToggleSound: () => void;
  onOpenScores: () => void;
  scoresAriaLabel?: string;
}

export function GameHud({
  emoji,
  title,
  leftExtra,
  rightExtra,
  pills,
  muted,
  onToggleSound,
  onOpenScores,
  scoresAriaLabel = "High Scores",
}: GameHudProps) {
  return (
    <header className="hud">
      <div className="hud-left">
        <Link to="/" className="back-btn" aria-label="Back to ublav Games" title="Back to ublav Games">
          ← Games
        </Link>
        {leftExtra}
        {title && (
          <div className="brand">
            {emoji && <span className="badge">{emoji}</span>}
            <h1>{title}</h1>
          </div>
        )}
        <div className="pills">
          {pills.map((pill) => (
            <div key={pill.label} className="pill">
              <span className="label">{pill.label}</span>
              <span id={pill.id} className={pill.gold ? "val gold" : "val"}>
                {pill.value}
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="hud-right">
        {rightExtra}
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
          aria-label={scoresAriaLabel}
          title="Scores"
          onClick={onOpenScores}
        >
          🏆
        </button>
      </div>
    </header>
  );
}
