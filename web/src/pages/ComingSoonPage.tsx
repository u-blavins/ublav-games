import { Link, useParams } from "react-router-dom";
import { GAMES } from "../shared/registry";

export function ComingSoonPage() {
  const { slug } = useParams<{ slug: string }>();
  const game = GAMES.find((g) => g.slug === slug);

  return (
    <div className="shell" style={{ justifyContent: "center", alignItems: "center", textAlign: "center" }}>
      <div style={{ fontSize: "4rem", marginBottom: "1rem" }}>{game?.emoji ?? "🕹️"}</div>
      <h1 style={{ margin: "0 0 0.5rem" }}>{game?.title ?? "Coming Soon"}</h1>
      <p style={{ color: "var(--muted)", maxWidth: 420, margin: "0 0 1.5rem", lineHeight: 1.5 }}>
        This game isn&apos;t available yet. Head back to the arcade to play our live browser games!
      </p>
      <Link
        to="/"
        style={{
          display: "inline-block",
          padding: "0.75rem 1.4rem",
          borderRadius: 12,
          background: "linear-gradient(135deg, #22c55e, #16a34a)",
          color: "#052e16",
          fontWeight: 800,
          textDecoration: "none",
        }}
      >
        ← Back to Arcade
      </Link>
    </div>
  );
}
