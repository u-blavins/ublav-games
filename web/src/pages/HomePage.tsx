import { Link } from "react-router-dom";
import { GAMES } from "../shared/registry";
import "./HomePage.css";

export function HomePage() {
  return (
    <div className="shell">
      <header className="hero">
        <div className="eyebrow">🎄 ublav Christmas Arcade</div>
        <h1>ublav Games</h1>
        <p className="subtitle">
          Quick, mobile-friendly browser games — scores saved locally in your browser.
        </p>
      </header>

      <main className="grid">
        {GAMES.map((game) => (
          <Link key={game.slug} className="game-card" to={`/${game.slug}`}>
            <div className={`card-art ${game.artClass}`}>
              <span className="art-emoji">{game.emoji}</span>
              <span className="art-badge">{game.badge}</span>
            </div>
            <div className="card-body">
              <h2>{game.title}</h2>
              <p>{game.description}</p>
              <div className="card-footer">
                <span className="best-pill">{game.getBestLabel()}</span>
                <span className="play-cta">
                  {game.implemented ? "Play →" : "Coming in migration →"}
                </span>
              </div>
            </div>
          </Link>
        ))}
      </main>

      <footer className="footer">
        <span>games.ublav.com • Hosted on AWS CloudFront + S3 (eu-west-1)</span>
      </footer>
    </div>
  );
}
