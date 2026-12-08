import Link from "next/link";

export const revalidate = 3600;
import UnwrapForm from "@/components/UnwrapForm";

const LEVELS = ["#161b22", "#0e4429", "#006d32", "#26a641", "#39d353"];

export default function Home() {
  const year = new Date().getFullYear();
  // decorative, deterministic contribution grid
  const cells = Array.from({ length: 7 * 30 }, (_, i) => {
    const v = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    return LEVELS[v < 0.3 ? 0 : v < 0.55 ? 1 : v < 0.75 ? 2 : v < 0.9 ? 3 : 4];
  });

  return (
    <main className="landing">
      <div className="grid-bg" />
      <nav className="nav">
        <Link href="/" className="logo">
          <span className="logo-mark" /> git wrapped
        </Link>
        <div className="nav-links">
          <Link href="/vs">Head to head</Link>
          <Link href={`/${year}?u=octocat&mock=1`}>Demo</Link>
        </div>
      </nav>

      <section className="hero">
        <span className="pill">GitHub Wrapped {year} · free · no sign-up</span>
        <h1>
          Your year in code,
          <br />
          <em>unwrapped.</em>
        </h1>
        <p>Drop a GitHub username. We&apos;ll replay your {year} as a story — commits, streaks, languages, stars — and hand you a card worth sharing.</p>
        <UnwrapForm year={year} />
        <div className="sub-links">
          <Link href={`/${year}?u=octocat&mock=1`}>▶ Watch a demo</Link>
          <Link href={`/${year - 1}`}>Missed {year - 1}?</Link>
          <Link href="/vs">⚔ Compare two devs</Link>
        </div>
        <div className="mini-cal" aria-hidden>
          {cells.map((c, i) => (
            <i key={i} style={{ background: c }} />
          ))}
        </div>
      </section>

      <section className="features">
        {[
          ["Contributions", "Commits, PRs, issues & reviews"],
          ["Longest streak", "Your best unbroken run"],
          ["Best month", "When you were on fire"],
          ["Top languages", "What you actually wrote"],
          ["Stars", "Love from the internet"],
          ["Share card", "3 styles × 5 colours"],
        ].map(([t, d]) => (
          <div className="feature" key={t}>
            <b>{t}</b>
            <span>{d}</span>
          </div>
        ))}
      </section>

      <footer className="footer">Not affiliated with GitHub. Public data only.</footer>
    </main>
  );
}
