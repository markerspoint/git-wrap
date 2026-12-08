import Link from "next/link";
import { getWrapped, WrappedError } from "@/lib/github";
import { fmt } from "@/lib/themes";
import type { WrappedStats } from "@/lib/types";

export const metadata = { title: "Head to head — Git Wrapped" };

type Props = { searchParams: Promise<{ a?: string; b?: string; year?: string; mock?: string }> };

const ROWS: [string, (s: WrappedStats) => number][] = [
  ["Contributions", (s) => s.totalContributions],
  ["Commits", (s) => s.commits],
  ["Longest streak", (s) => s.longestStreak],
  ["Active days", (s) => s.activeDays],
  ["Pull requests", (s) => s.pullRequests],
  ["Stars", (s) => s.stars],
  ["Followers", (s) => s.followers],
];

export default async function Versus({ searchParams }: Props) {
  const sp = await searchParams;
  const year = Number(sp.year) || new Date().getFullYear();
  const mock = sp.mock === "1";

  let a: WrappedStats | null = null;
  let b: WrappedStats | null = null;
  let error = "";
  if (sp.a && sp.b) {
    try {
      [a, b] = await Promise.all([getWrapped(sp.a, year, mock), getWrapped(sp.b, year, mock)]);
    } catch (e) {
      error = e instanceof WrappedError ? e.message : "Something went wrong talking to GitHub.";
    }
  }

  let scoreA = 0, scoreB = 0;
  if (a && b) for (const [, f] of ROWS) { if (f(a) > f(b)) scoreA++; else if (f(b) > f(a)) scoreB++; }

  return (
    <main className="landing">
      <nav className="nav">
        <Link href="/" className="logo"><span className="logo-mark" /> git wrapped</Link>
        <div className="nav-links"><Link href="/">Unwrap yours</Link></div>
      </nav>
      <div className="vs-wrap">
        <h1 style={{ fontSize: "clamp(36px, 8vw, 64px)", letterSpacing: "-0.05em", margin: "12px 0 8px" }}>Head to head</h1>
        <p style={{ color: "var(--muted)", marginTop: 0 }}>Two devs. One year. Commits, streaks, active days and stars.</p>
        <form className="vs-form" action="/vs">
          <input name="a" defaultValue={sp.a} placeholder="username one" required />
          <span className="x">vs</span>
          <input name="b" defaultValue={sp.b} placeholder="username two" required />
          <input type="hidden" name="year" value={year} />
          {mock && <input type="hidden" name="mock" value="1" />}
          <button className="btn">Fight</button>
        </form>
        {error && <p className="err">{error}</p>}

        {a && b && (
          <>
            <div className="vs-head">
              <Link href={`/${year}?u=${a.login}${mock ? "&mock=1" : ""}`} style={{ textDecoration: "none" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={a.avatarUrl} alt="" />
                <div className="name">@{a.login}</div>
              </Link>
              <div className="score">{scoreA} – {scoreB}</div>
              <Link href={`/${year}?u=${b.login}${mock ? "&mock=1" : ""}`} style={{ textDecoration: "none" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={b.avatarUrl} alt="" />
                <div className="name">@{b.login}</div>
              </Link>
            </div>
            {ROWS.map(([label, f]) => (
              <div className="vs-row" key={label}>
                <div className={`val ${f(a!) > f(b!) ? "win" : ""}`}>{fmt(f(a!))}</div>
                <div className="label">{label}</div>
                <div className={`val ${f(b!) > f(a!) ? "win" : ""}`}>{fmt(f(b!))}</div>
              </div>
            ))}
            <p style={{ textAlign: "center", color: "var(--muted)", marginTop: 28 }}>
              {scoreA === scoreB ? "Dead heat. Rematch next year." : `@${scoreA > scoreB ? a.login : b.login} takes ${year}.`}
            </p>
          </>
        )}
      </div>
    </main>
  );
}
