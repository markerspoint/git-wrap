"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PixelNumber } from "@/components/Cells";
import type { WrappedStats } from "@/lib/types";
import { fmt, MONTHS, MONTHS_LONG, plural, STYLE_NAMES, STYLES, THEMES, WEEKDAYS, type CardStyle } from "@/lib/themes";

const DURATION = 6000;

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
  const [paused, setPaused] = useState(false);
  const [themeId, setThemeId] = useState(initialTheme);
  const [style, setStyle] = useState<CardStyle>(initialStyle);
  const [copied, setCopied] = useState(false);
  const theme = THEMES[themeId];

  const slides = useMemo(() => buildSlides(s), [s]);
  const last = slides.length; // index of the save/share slide
  const count = slides.length + 1;

  const next = useCallback(() => setI((x) => Math.min(x + 1, last)), [last]);
  const prev = useCallback(() => setI((x) => Math.max(x - 1, 0)), []);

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

  const vars = {
    "--t-bg": theme.bg,
    "--t-ink": theme.ink,
    "--t-muted": theme.muted,
    "--t-rule": theme.rule,
    ...Object.fromEntries(theme.scale.map((c, k) => [`--t-l${k}`, c])),
    "--dur": `${DURATION}ms`,
  } as React.CSSProperties;

  return (
    <main className="story">
      <div
        className="stage"
        style={vars}
        onPointerDown={() => i < last && setPaused(true)}
        onPointerUp={() => setPaused(false)}
        onPointerLeave={() => setPaused(false)}
      >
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
          <section className="slide" key={i} aria-live="polite">
            {slides[i]}
          </section>
        ) : (
          <section className="slide share" key="share">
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
                    {[1, 2, 3, 4].map((l) => <i key={l} style={{ background: t.scale[l] }} />)}
                  </button>
                ))}
              </div>
            </div>
            <div className="acts">
              <a className="btn" href={imgUrl} download={`${s.login}-${s.year}.png`}>Save image</a>
              <button className="btn" onClick={share}>{copied ? "Link copied" : "Share link"}</button>
              <button className="btn plain" onClick={() => setI(0)}>Play again</button>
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

function buildSlides(s: WrappedStats): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const first = s.name.split(" ")[0];

  out.push(
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="avatar" src={s.avatarUrl} alt="" />
      <h1 className="display" style={{ fontSize: "clamp(34px, 10vw, 50px)" }}>
        {first}&apos;s {s.year} on GitHub
      </h1>
      <p className="aside">Tap the right side to go forward, the left to go back. Hold to pause.</p>
    </>,
  );

  out.push(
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
    </>,
  );

  out.push(
    <>
      <p className="say">You were active on</p>
      <PixelNumber value={String(s.activeDays)} label={String(s.activeDays)} />
      <p className="say">
        days, {Math.round((s.activeDays / Math.max(1, s.days.length)) * 100)}% of the year so far.
      </p>
      <div className="cal"><Calendar days={s.days} year={s.year} /></div>
    </>,
  );

  out.push(
    <>
      <p className="say">Your longest streak was</p>
      <PixelNumber value={String(s.longestStreak)} label={String(s.longestStreak)} />
      <p className="say">{s.longestStreak === 1 ? "day." : "days in a row."}</p>
      {s.longestStreakStart && s.longestStreakEnd && s.longestStreak > 1 && (
        <p className="aside">It ran from {day(s.longestStreakStart)} to {day(s.longestStreakEnd)}.</p>
      )}
    </>,
  );

  if (s.bestMonth) {
    const max = Math.max(...s.months, 1);
    out.push(
      <>
        <p className="say">
          <strong>{MONTHS_LONG[s.bestMonth.month]}</strong> was your busiest month, with{" "}
          {plural(s.bestMonth.count, "contribution")}.
        </p>
        <div className="cols" aria-hidden>
          {s.months.map((m, k) => (
            <div key={k}>
              <i className={k === s.bestMonth!.month ? "top" : ""} style={{ height: `${(m / max) * 100}%` }} />
              <span>{MONTHS[k][0]}</span>
            </div>
          ))}
        </div>
      </>,
    );
  }

  const wmax = Math.max(...s.weekdays, 1);
  const wbest = s.weekdays.indexOf(wmax);
  out.push(
    <>
      <p className="say">
        You got the most done on <strong>{WEEKDAYS[wbest]}s</strong>.
      </p>
      <div className="cols" style={{ height: 120 }} aria-hidden>
        {s.weekdays.map((w, k) => (
          <div key={k}>
            <i className={k === wbest ? "top" : ""} style={{ height: `${(w / wmax) * 100}%` }} />
            <span>{WEEKDAYS[k].slice(0, 3)}</span>
          </div>
        ))}
      </div>
      {s.bestDay && (
        <p className="aside">
          Your single biggest day was <b>{day(s.bestDay.date)}</b>, with {plural(s.bestDay.count, "contribution")}.
        </p>
      )}
    </>,
  );

  if (s.topLanguages.length) {
    out.push(
      <>
        <p className="say">
          Most of your code was <strong>{s.topLanguages[0].name}</strong>.
        </p>
        <div className="langs">
          {s.topLanguages.map((l) => (
            <div className="lang" key={l.name}>
              <span>{l.name}</span>
              <span>{l.share}%</span>
              <div className="track"><i style={{ width: `${l.share}%`, background: l.color }} /></div>
            </div>
          ))}
        </div>
        <p className="aside">Share of {s.source === "graphql" ? "commits" : "repositories"} by main language.</p>
      </>,
    );
  }

  out.push(
    <>
      <p className="say">Your repositories have</p>
      <PixelNumber value={fmt(s.stars)} label={fmt(s.stars)} />
      <p className="say">{s.stars === 1 ? "star." : "stars."}</p>
      {s.topRepo && (
        <p className="aside">
          You {s.topRepo.commits ? `made ${plural(s.topRepo.commits, "commit")} to` : "worked most on"}{" "}
          <b>{s.topRepo.name}</b>
          {s.topRepo.commits ? ", more than any other repository." : "."}
        </p>
      )}
    </>,
  );

  out.push(
    <>
      <p className="aside">If your year had a title</p>
      <h2 className="display" style={{ fontSize: "clamp(40px, 12vw, 64px)" }}>{s.persona.title}</h2>
      <p className="say" style={{ fontWeight: 500 }}>{s.persona.blurb}</p>
    </>,
  );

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
