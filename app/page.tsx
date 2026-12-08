import Link from "next/link";
import { Mark, PixelNumber } from "@/components/Cells";
import UnwrapForm from "@/components/UnwrapForm";
import { yearGrid } from "@/lib/pixels";
import { AUTHOR } from "@/lib/site";
import { LANG, SLIDE_THEMES, type Theme } from "@/lib/themes";

export const revalidate = 3600;

// each digit of the year gets its own colour
const DIGITS = [LANG.HTML, LANG.TypeScript, LANG.CSS, LANG.Ruby];

const vars = (t: Theme) =>
  ({
    "--bg": t.bg, "--ink": t.ink, "--pop": t.pop, "--muted": t.muted,
    ...Object.fromEntries(t.scale.map((c, k) => [`--l${k}`, c])),
  }) as React.CSSProperties;

const BARS = [38, 52, 30, 44, 61, 47, 70, 58, 100, 66, 41, 20];

function Samples() {
  const T = SLIDE_THEMES;
  return (
    <>
      <div className="mini" style={vars(T[1])}>
        <p>This year you made</p>
        <PixelNumber value="1,739" label="1,739" />
        <p>contributions.</p>
      </div>
      <div className="mini" style={vars(T[3])}>
        <p>Your longest streak was</p>
        <PixelNumber value="15" label="15" maxCell={18} />
        <p>days in a row.</p>
      </div>
      <div className="mini" style={vars(T[4])}>
        <p className="soft">Your busiest month was</p>
        <p className="word" style={{ color: "var(--pop)" }}>September</p>
        <div className="mini-bars" aria-hidden>
          {BARS.map((h, k) => <i key={k} className={h === 100 ? "top" : ""} style={{ height: `${h}%` }} />)}
        </div>
      </div>
      <div className="mini" style={vars(T[2])}>
        <p>You showed up on</p>
        <PixelNumber value="218" label="218" />
        <p>days.</p>
      </div>
      <div className="mini" style={vars(T[5])}>
        <p className="soft">You got the most done on</p>
        <p className="word">Fridays</p>
        <div className="mini-bars" aria-hidden>
          {[35, 80, 85, 70, 78, 100, 30].map((h, k) => <i key={k} className={h === 100 ? "top" : ""} style={{ height: `${h}%` }} />)}
        </div>
      </div>
      <div className="mini" style={vars(T[8])}>
        <p className="soft">If the year had a title</p>
        <p className="word">Weekend builder</p>
      </div>
    </>
  );
}

export default function Home() {
  const year = new Date().getFullYear();
  const grid = yearGrid(year);

  return (
    <div className="lp">
      <section className="lp-hero">
        <div className="wrap">
          <header className="top">
            <Link href="/" className="brand">
              <Mark /> git wrapped
            </Link>
            <nav>
              <Link href="/vs">Compare</Link>
            </nav>
          </header>

          <div className="cells lp-graph" role="img" aria-label={`A contribution graph with ${year} drawn in it`}>
            {grid.flatMap((col, c) =>
              col.map((d, r) => (
                <i
                  key={`${c}-${r}`}
                  data-on={d === null ? undefined : ""}
                  style={{ ["--c" as string]: c, background: d === null ? undefined : DIGITS[d % 4] }}
                />
              )),
            )}
          </div>

          <h1 className="display">
            <span>Your</span> <span>{year}</span> <span>on</span> <span>GitHub,</span> <span>played</span> <span>back.</span>
          </h1>
          <p className="lp-lede">
            Enter a username and watch the year as a story, with music: your contributions, longest streak, busiest
            month and top language. Save it as an image at the end.
          </p>
          <UnwrapForm year={year} />
          <div className="more">
            <Link href={`/${year}?u=octocat&mock=1`}>Watch a sample</Link>
            <Link href={`/${year - 1}`}>See {year - 1} instead</Link>
            <Link href="/vs">Compare two accounts</Link>
          </div>
        </div>
      </section>

      <section className="lp-show">
        <div className="wrap">
          <h2 className="display">What you&apos;ll see</h2>
          <p>Nine slides like these, made from your own numbers. These ones use sample data.</p>
        </div>
        <div className="reel">
          <div className="reel-track">
            <Samples />
            <div className="reel-copy" aria-hidden>
              <Samples />
            </div>
          </div>
        </div>
      </section>

      <footer className="lp-foot">
        <div className="wrap">
          <span>Uses public GitHub data. Not made by or affiliated with GitHub.</span>
          <a href={AUTHOR.url} target="_blank" rel="noopener">Developed by {AUTHOR.name}</a>
        </div>
      </footer>
    </div>
  );
}
