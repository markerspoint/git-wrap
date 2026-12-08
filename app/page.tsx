import Link from "next/link";
import { Mark } from "@/components/Cells";
import UnwrapForm from "@/components/UnwrapForm";
import { yearGrid } from "@/lib/pixels";
import { LANG } from "@/lib/themes";

const DIGITS: [string, string][] = [
  ["JavaScript", LANG.JavaScript],
  ["HTML", LANG.HTML],
  ["TypeScript", LANG.TypeScript],
  ["CSS", LANG.CSS],
];

export const revalidate = 3600;

export default function Home() {
  const year = new Date().getFullYear();
  const grid = yearGrid(year);

  return (
    <div className="wrap">
      <header className="top">
        <Link href="/" className="brand">
          <Mark /> git wrapped
        </Link>
        <nav>
          <Link href="/vs">Compare</Link>
        </nav>
      </header>

      <main className="hero">
        <div className="cells" role="img" aria-label={`A contribution graph with ${year} drawn in it`}>
          {grid.flatMap((col, c) =>
            col.map((d, r) => (
              <i
                key={`${c}-${r}`}
                data-on={d === null ? undefined : ""}
                style={{ ["--c" as string]: c, background: d === null ? undefined : DIGITS[d % 4][1] }}
              />
            )),
          )}
        </div>
        <div className="graph-meta">
          <span>Jan – Dec {year}</span>
          <span className="legend">
            {DIGITS.map(([name, color]) => (
              <span key={name}>
                <i style={{ background: color }} />
                {name}
              </span>
            ))}
          </span>
        </div>

        <div className="intro">
          <h1 className="display">Your {year} on GitHub</h1>
          <p>
            Enter a username to play back the year: how much you contributed, your longest streak, your busiest
            month and the languages you used. At the end you can save it as an image.
          </p>
          <UnwrapForm year={year} />
          <div className="more">
            <Link href={`/${year}?u=octocat&mock=1`}>Try it with sample data</Link>
            <Link href={`/${year - 1}`}>See {year - 1} instead</Link>
            <Link href="/vs">Compare two accounts</Link>
          </div>
        </div>
      </main>

      <footer className="foot">Uses public GitHub data. Not made by or affiliated with GitHub.</footer>
    </div>
  );
}
