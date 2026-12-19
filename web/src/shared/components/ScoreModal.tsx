import type { ReactNode } from "react";

export interface ScoreStatBox {
  id?: string;
  label: string;
  value: string;
  gold?: boolean;
}

export interface ScoreListEntry {
  key: string;
  left: ReactNode;
  right?: ReactNode;
}

interface ScoreModalProps {
  title: string;
  ariaLabel?: string;
  headerSlot?: ReactNode;
  stats: ScoreStatBox[];
  listHeading: string;
  entries: ScoreListEntry[];
  emptyText: string;
  primaryLabel?: string;
  onPrimary?: () => void;
  onClose: () => void;
  onReset: () => void;
}

export function ScoreModal({
  title,
  ariaLabel,
  headerSlot,
  stats,
  listHeading,
  entries,
  emptyText,
  primaryLabel = "Back to Game",
  onPrimary,
  onClose,
  onReset,
}: ScoreModalProps) {
  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabel ? undefined : "score-modal-title"}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal">
        <div className="modal-header">
          <h2 id="score-modal-title">{title}</h2>
          <button className="close-btn" type="button" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </div>

        {headerSlot}

        {stats.length === 1 ? (
          <div className="stat-box single">
            <div className="stat-label">{stats[0].label}</div>
            <div id={stats[0].id} className={stats[0].gold ? "stat-val gold" : "stat-val"}>
              {stats[0].value}
            </div>
          </div>
        ) : (
          <div className="stats-grid">
            {stats.map((st) => (
              <div key={st.label} className="stat-box">
                <div className="stat-label">{st.label}</div>
                <div id={st.id} className={st.gold ? "stat-val gold" : "stat-val"}>
                  {st.value}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="board-section">
          <h3>{listHeading}</h3>
          <ol className="score-list">
            {entries.length === 0 ? (
              <li>
                <span>{emptyText}</span>
              </li>
            ) : (
              entries.map((entry) => (
                <li key={entry.key}>
                  {entry.left}
                  {entry.right}
                </li>
              ))
            )}
          </ol>
        </div>

        <div className="modal-actions">
          <button className="primary-btn" type="button" onClick={onPrimary ?? onClose}>
            {primaryLabel}
          </button>
          <button className="danger-btn" type="button" onClick={onReset}>
            Reset
          </button>
        </div>
      </div>
    </div>
  );
}
