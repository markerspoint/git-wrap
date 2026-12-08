import Link from "next/link";
import { Mark } from "@/components/Cells";
import { getWrapped, WrappedError } from "@/lib/github";
import { fmt } from "@/lib/themes";
import type { WrappedStats } from "@/lib/types";

export const metadata = { title: "Compare two GitHub accounts" };

type Props = { searchParams: Promise<{ a?: string; b?: string; year?: string; mock?: string }> };

const ROWS: [string, (s: WrappedStats) => number][] = [
  ["Contributions", (s) => s.totalContributions],
  ["Commits", (s) => s.commits],
  ["Pull requests", (s) => s.pullRequests],
  ["Longest streak (days)", (s) => s.longestStreak],
  ["Active days", (s) => s.activeDays],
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
      error = e instanceof WrappedError ? e.message : "Couldn't reach GitHub. Try again in a minute.";
    }
  }

  let winsA = 0, winsB = 0;
  if (a && b) for (const [, f] of ROWS) { if (f(a) > f(b)) winsA++; else if (f(b) > f(a)) winsB++; }
  const link = (s: WrappedStats) => `/${year}?u=${s.login}${mock ? "&mock=1" : ""}`;

  return (
    <div className="wrap">
      <header className="top">
        <Link href="/" className="brand"><Mark /> git wrapped</Link>
        <nav><Link href="/">See your year</Link></nav>
      </header>
      <main className="vs">
        <h1 className="display">Compare two accounts</h1>
        <p>See how two GitHub accounts&apos; {year} line up, side by side.</p>
        <form className="vs-form" action="/vs">
          <div className="field"><label htmlFor="a">@</label><input id="a" name="a" defaultValue={sp.a} placeholder="First username" required /></div>
          <span className="and">and</span>
          <div className="field"><label htmlFor="b">@</label><input id="b" name="b" defaultValue={sp.b} placeholder="Second username" required /></div>
          <input type="hidden" name="year" value={year} />
          {mock && <input type="hidden" name="mock" value="1" />}
          <button className="btn">Compare</button>
        </form>
        {error && <p className="err">{error}</p>}

        {a && b && (
          <>
            <table className="vs-table">
              <thead>
                <tr>
                  <th scope="col"><span className="sr">Stat</span></th>
                  {[a, b].map((s) => (
                    <th scope="col" key={s.login}>
                      <Link href={link(s)}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={s.avatarUrl} alt="" />@{s.login}
                      </Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ROWS.map(([label, f]) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    <td className={f(a!) > f(b!) ? "lead" : ""}>{fmt(f(a!))}</td>
                    <td className={f(b!) > f(a!) ? "lead" : ""}>{fmt(f(b!))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="verdict">
              {winsA === winsB
                ? `Tied: each account leads on ${winsA} of ${ROWS.length}.`
                : `@${winsA > winsB ? a.login : b.login} leads on ${Math.max(winsA, winsB)} of ${ROWS.length}.`}
            </p>
          </>
        )}
      </main>
    </div>
  );
}
