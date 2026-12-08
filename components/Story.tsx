"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PixelNumber } from "@/components/Cells";
import type { WrappedStats } from "@/lib/types";
import { noise } from "@/lib/pixels";
import {
  fmt, inkFor, LANG, makeTheme, MONTHS, MONTHS_LONG, plural, SLIDE_THEMES, STYLE_NAMES, STYLES, THEMES, WEEKDAYS,
  type CardStyle, type Theme,
} from "@/lib/themes";

type Slide = { theme: Theme; cut?: "br" | "bl"; body: React.ReactNode };

const vars = (t: Theme) =>
  ({
    "--bg": t.bg, "--ink": t.ink, "--pop": t.pop, "--muted": t.muted, "--rule": t.rule,
    ...Object.fromEntries(t.scale.map((c, k) => [`--l${k}`, c])),
  }) as React.CSSProperties;

/** A chunk of contribution graph stuck to the edge of a slide. */
function Cutout({ seed, pos }: { seed: number; pos: "br" | "bl" }) {
  return (
    <div className={`cutout ${pos}`} aria-hidden>
      {Array.from({ length: 25 }, (_, k) => {
        const n = noise(k, seed);
        const bg = n < 0.3 ? "transparent" : n < 0.55 ? "var(--l2)" : n < 0.8 ? "var(--l3)" : "var(--pop)";
        return <i key={k} style={{ background: bg }} />;
      })}
    </div>
  );
}

const DURATION = 6000;

/** Big display word that always fits the slide width (wide Mona Sans ≈ 0.75em per character). */
const fit = (text: string, max = 74) => {
  const longest = Math.max(1, ...text.split(" ").map((w) => w.length)); // words may wrap, but never break
  return { fontSize: `min(${max}px, ${(118 / longest).toFixed(1)}cqi)` };
};

const day = (d: string) =>
  new Date(d + "T00:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });

export default function Story({
  stats: s,
  initialTheme,
  initialStyle,
  mock,
}: {
  stats: WrappedStats;
  initialTheme: number;
  initialStyle: CardStyle;
  mock: boolean;
}) {
  const [i, setI] = useState(0);
  const [from, setFrom] = useState(0);
  const [paused, setPaused] = useState(false);
  const [themeId, setThemeId] = useState(initialTheme);
  const [style, setStyle] = useState<CardStyle>(initialStyle);
  const [copied, setCopied] = useState(false);
  const theme = THEMES[themeId];

  const slides = useMemo(() => buildSlides(s), [s]);
  const last = slides.length; // index of the save/share slide
  const count = slides.length + 1;

  const iRef = useRef(i);
  iRef.current = i;
  const go = useCallback(
    (n: number) => {
      const x = iRef.current;
      const to = Math.max(0, Math.min(n, last));
      if (to === x) return;
      setFrom(x);
      setI(to);
    },
    [last],
  );
  const next = useCallback(() => go(iRef.current + 1), [go]);
  const prev = useCallback(() => go(iRef.current - 1), [go]);

  // autoplay with pause/resume
  const started = useRef(0);
  const remaining = useRef(DURATION);
  useEffect(() => {
    remaining.current = DURATION;
  }, [i]);
  useEffect(() => {
    if (i >= last || paused) return;
    started.current = Date.now();
    const t = setTimeout(next, remaining.current);
    return () => {
      clearTimeout(t);
      remaining.current = Math.max(0, remaining.current - (Date.now() - started.current));
    };
  }, [i, paused, last, next]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLButtonElement) return;
      if (e.key === "ArrowRight" || e.key === " ") next();
      if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev]);

  const q = new URLSearchParams({ u: s.login, year: String(s.year), theme: String(themeId), style });
  if (mock) q.set("mock", "1");
  const imgUrl = `/og?${q}`;
  const pq = new URLSearchParams({ u: s.login, theme: String(themeId), style });
  if (mock) pq.set("mock", "1");
  const pageUrl = `/${s.year}?${pq}`;

  async function share() {
    const url = location.origin + pageUrl;
    const text = `${plural(s.totalContributions, "contribution")} on GitHub in ${s.year}, longest streak ${plural(s.longestStreak, "day")}.`;
    try {
      if (navigator.share) await navigator.share({ title: `${s.year} on GitHub`, text, url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {}
  }

  const themeAt = (k: number) => (k < last ? slides[k].theme : theme);
  const current = themeAt(i);

  return (
    <main className="story">
      <div
        className="stage"
        style={{ ...vars(current), "--dur": `${DURATION}ms` } as React.CSSProperties}
        onPointerDown={() => i < last && setPaused(true)}
        onPointerUp={() => setPaused(false)}
        onPointerLeave={() => setPaused(false)}
      >
        {from !== i && <div className="under" style={vars(themeAt(from))} aria-hidden />}
        <div className="bars" aria-hidden>
          {Array.from({ length: count }, (_, k) => (
            <div key={k} className={`bar${k < i ? " done" : ""}${k === i ? " active" : ""}${paused ? " paused" : ""}`}>
              <i key={k === i ? `a${i}` : k} />
            </div>
          ))}
        </div>
        <div className="story-top">
          <div className="who">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.avatarUrl} alt="" />@{s.login}
            {mock && <small>sample data</small>}
          </div>
          <Link href="/" className="close">Close</Link>
        </div>

        {i < last && (
          <>
            <div className="tap left" onClick={prev} aria-label="Previous" />
            <div className="tap right" onClick={next} aria-label="Next" />
          </>
        )}

        {i < last ? (
          <section className={`slide${from !== i ? " wipe" : ""}`} key={i} style={vars(current)} aria-live="polite">
            {slides[i].cut && <Cutout seed={i * 7 + 3} pos={slides[i].cut!} />}
            {slides[i].body}
          </section>
        ) : (
          <section className={`slide share${from !== i ? " wipe" : ""}`} key="share" style={vars(current)}>
            <h2 className="say">Save your {s.year}</h2>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="share-img" src={imgUrl} alt={`Image summarising @${s.login}'s ${s.year}`} key={imgUrl} />
            <div className="opts">
              <div className="opt">
                <span>Layout</span>
                <div className="seg">
                  {STYLES.map((st) => (
                    <button key={st} aria-pressed={st === style} onClick={() => setStyle(st)}>
                      {STYLE_NAMES[st]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="opt">
                <span>Colours</span>
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    className="swatch"
                    style={{ background: t.bg }}
                    aria-pressed={t.id === themeId}
                    onClick={() => setThemeId(t.id)}
                    title={t.name}
                    aria-label={t.name}
                  >
                    <i style={{ background: t.pop }} />
                  </button>
                ))}
              </div>
            </div>
            <div className="acts">
              <a className="btn" href={imgUrl} download={`${s.login}-${s.year}.png`}>Save image</a>
              <button className="btn" onClick={share}>{copied ? "Link copied" : "Share link"}</button>
              <button className="btn plain" onClick={() => go(0)}>Play again</button>
              <Link className="btn plain" href={`/vs?a=${s.login}`}>Compare</Link>
            </div>
            {s.source === "public" && (
              <p className="note">Commits, pull requests and reviews aren&apos;t split out because this server has no GitHub token.</p>
            )}
          </section>
        )}
      </div>
    </main>
  );
}

/* ------------------------------------------------------------------ */

function buildSlides(s: WrappedStats): Slide[] {
  const T = SLIDE_THEMES;
  const out: Slide[] = [];
  const first = s.name.split(" ")[0];

  out.push({
    theme: T[0],
    cut: "br",
    body: (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="avatar" src={s.avatarUrl} alt="" />
        <h1 className="display" style={{ fontSize: "clamp(40px, 12vw, 60px)" }}>
          {first}&apos;s {s.year} on GitHub
        </h1>
        <p className="aside">Tap the right side to go forward, the left to go back. Hold to pause.</p>
      </>
    ),
  });

  out.push({
    theme: T[1],
    body: (
      <>
        <p className="say">This year you made</p>
        <PixelNumber value={fmt(s.totalContributions)} label={fmt(s.totalContributions)} />
        <p className="say">contributions.</p>
        {s.source !== "public" && (
          <ul className="facts">
            <li><span>Commits</span><b>{fmt(s.commits)}</b></li>
            <li><span>Pull requests</span><b>{fmt(s.pullRequests)}</b></li>
            <li><span>Code reviews</span><b>{fmt(s.reviews)}</b></li>
            <li><span>Issues</span><b>{fmt(s.issues)}</b></li>
          </ul>
        )}
      </>
    ),
  });

  out.push({
    theme: T[2],
    body: (
      <>
        <p className="say">You showed up on</p>
        <PixelNumber value={String(s.activeDays)} label={String(s.activeDays)} />
        <p className="say">days.</p>
        <div className="cal"><Calendar days={s.days} year={s.year} /></div>
        <p className="aside">That&apos;s {Math.round((s.activeDays / Math.max(1, s.days.length)) * 100)}% of the year so far.</p>
      </>
    ),
  });

  out.push({
    theme: T[3],
    cut: "br",
    body: (
      <>
        <p className="say">Your longest streak was</p>
        <PixelNumber value={String(s.longestStreak)} label={String(s.longestStreak)} maxCell={30} />
        <p className="say">{s.longestStreak === 1 ? "day." : "days in a row."}</p>
        {s.longestStreakStart && s.longestStreakEnd && s.longestStreak > 1 && (
          <p className="aside">It ran from <b>{day(s.longestStreakStart)}</b> to <b>{day(s.longestStreakEnd)}</b>.</p>
        )}
      </>
    ),
  });

  if (s.bestMonth) {
    const max = Math.max(...s.months, 1);
    out.push({
      theme: T[4],
      body: (
        <>
          <p className="say soft">Your busiest month was</p>
          <h2 className="display" style={{ ...fit(MONTHS_LONG[s.bestMonth.month]), color: "var(--pop)" }}>
            {MONTHS_LONG[s.bestMonth.month]}
          </h2>
          <p className="say soft">with {plural(s.bestMonth.count, "contribution")}.</p>
          <div className="cols" aria-hidden>
            {s.months.map((m, k) => (
              <div key={k}>
                <i className={k === s.bestMonth!.month ? "top" : ""} style={{ height: `${(m / max) * 100}%`, ["--k" as string]: k }} />
                <span>{MONTHS[k][0]}</span>
              </div>
            ))}
          </div>
        </>
      ),
    });
  }

  const wmax = Math.max(...s.weekdays, 1);
  const wbest = s.weekdays.indexOf(wmax);
  out.push({
    theme: T[5],
    cut: "bl",
    body: (
      <>
        <p className="say soft">You got the most done on</p>
        <h2 className="display" style={fit(WEEKDAYS[wbest] + "s")}>{WEEKDAYS[wbest]}s</h2>
        <div className="cols" style={{ height: 130 }} aria-hidden>
          {s.weekdays.map((w, k) => (
            <div key={k}>
              <i className={k === wbest ? "top" : ""} style={{ height: `${(w / wmax) * 100}%`, ["--k" as string]: k }} />
              <span>{WEEKDAYS[k].slice(0, 3)}</span>
            </div>
          ))}
        </div>
        {s.bestDay && (
          <p className="aside">
            Your biggest single day was <b>{day(s.bestDay.date)}</b>, with {plural(s.bestDay.count, "contribution")}.
          </p>
        )}
      </>
    ),
  });

  if (s.topLanguages.length) {
    const top = s.topLanguages[0];
    const ink = inkFor(top.color);
    out.push({
      // this slide takes the colour GitHub uses for your top language
      theme: makeTheme(16, "language", top.color, ink, ink === "#ffffff" ? LANG.JavaScript : "#14110f"),
      body: (
        <>
          <p className="say soft">Most of your code was</p>
          <h2 className="display" style={fit(top.name)}>{top.name}</h2>
          <div className="langs">
            {s.topLanguages.map((l) => (
              <div className="lang" key={l.name}>
                <span>{l.name}</span>
                <span>{l.share}%</span>
                <div className="track"><i style={{ width: `${l.share}%` }} /></div>
              </div>
            ))}
          </div>
          <p className="aside">
            Share of {s.source === "graphql" ? "commits" : "repositories"} by main language. This slide is the colour GitHub uses for {top.name}.
          </p>
        </>
      ),
    });
  }

  out.push({
    theme: T[7],
    cut: "bl",
    body: (
      <>
        <p className="say">Your repositories have</p>
        <PixelNumber value={fmt(s.stars)} label={fmt(s.stars)} maxCell={30} />
        <p className="say">{s.stars === 1 ? "star." : "stars."}</p>
        {s.topRepo && (
          <p className="aside">
            You {s.topRepo.commits ? `made ${plural(s.topRepo.commits, "commit")} to` : "worked most on"} <b>{s.topRepo.name}</b>
            {s.topRepo.commits ? ", more than any other repository." : "."}
          </p>
        )}
      </>
    ),
  });

  out.push({
    theme: T[8],
    cut: "br",
    body: (
      <>
        <p className="say soft">If {s.year} had a title, it would be</p>
        <h2 className="display" style={fit(s.persona.title, 82)}>{s.persona.title}</h2>
        <p className="say soft">{s.persona.blurb}</p>
      </>
    ),
  });

  return out;
}

function Calendar({ days, year }: { days: WrappedStats["days"]; year: number }) {
  const offset = new Date(Date.UTC(year, 0, 1)).getUTCDay();
  const nonzero = days.map((d) => d.count).filter(Boolean).sort((a, b) => a - b);
  const q = (p: number) => nonzero[Math.floor(p * (nonzero.length - 1))] ?? 1;
  const [q1, q2, q3] = [q(0.25), q(0.5), q(0.75)];
  const level = (c: number) => (c === 0 ? 0 : c <= q1 ? 1 : c <= q2 ? 2 : c <= q3 ? 3 : 4);
  return (
    <div className="cells" aria-hidden>
      {Array.from({ length: offset }, (_, k) => <i key={`p${k}`} data-l="x" />)}
      {days.map((d) => <i key={d.date} data-l={level(d.count)} title={`${d.date}: ${d.count}`} />)}
    </div>
  );
}
