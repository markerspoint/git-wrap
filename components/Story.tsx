"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PixelNumber } from "@/components/Cells";
import type { WrappedStats } from "@/lib/types";
import { Music } from "@/lib/music";
import { noise } from "@/lib/pixels";
import {
  fmt, inkFor, LANG, makeTheme, MONTHS, MONTHS_LONG, plural, SLIDE_THEMES, STYLE_NAMES, STYLES, THEMES, WEEKDAYS,
  type CardStyle, type Theme,
} from "@/lib/themes";

type Slide = { theme: Theme; cut?: "br" | "bl"; tease?: string; burst?: boolean; body: React.ReactNode };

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

const DURATION = 8000;

/** Big display word that always fits the slide width (wide Mona Sans ≈ 0.75em per character). */
const fit = (text: string, max = 74) => {
  const longest = Math.max(1, ...text.split(" ").map((w) => w.length)); // words may wrap, but never break
  return { fontSize: `min(${max}px, ${(118 / longest).toFixed(1)}cqi)` };
};

const cssVar = (o: Record<string, string | number>) => o as React.CSSProperties;

/** The line that opens a slide: words land one at a time, then the whole thing lifts away. */
function Tease({ text }: { text: string }) {
  return (
    <div className="tease" aria-hidden>
      <p className="display">
        {text.split(" ").map((w, k) => (
          <span key={k} style={cssVar({ "--k": k })}>{w} </span>
        ))}
      </p>
    </div>
  );
}

/** A display word whose letters drop in one by one. */
function Letters({ text }: { text: string }) {
  let k = 0;
  return (
    <span className="letters" aria-label={text}>
      {text.split(" ").map((word, w) => (
        <span key={w} aria-hidden>
          {[...word].map((ch) => (
            <i key={k} style={cssVar({ "--k": k++ })}>{ch}</i>
          ))}
        </span>
      )).flatMap((el, w) => (w ? [" ", el] : [el]))}
    </span>
  );
}

/** A number that counts up once its part of the slide has appeared. */
function Count({ to, delay = 2300, suffix = "", decimals = 0 }: { to: number; delay?: number; suffix?: string; decimals?: number }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setV(to);
    let raf = 0;
    const timer = setTimeout(() => {
      const t0 = performance.now();
      const tick = (t: number) => {
        const p = Math.min(1, (t - t0) / 900);
        setV(to * (1 - (1 - p) ** 3));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, delay);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [to, delay]);
  return <>{decimals ? v.toFixed(decimals) : fmt(Math.round(v))}{suffix}</>;
}

/** Squares thrown out from the middle of the slide. */
function Burst({ seed }: { seed: number }) {
  return (
    <div className="burst" aria-hidden>
      {Array.from({ length: 22 }, (_, k) => {
        // land above or below the text in the middle of the slide, never on it
        const x = noise(k, seed) * 100 - 50;
        const y = (k % 2 ? 1 : -1) * (36 + noise(k, seed + 1) * 46);
        return (
          <i
            key={k}
            style={cssVar({
              "--x": `${x.toFixed(1)}cqi`,
              "--y": `${y.toFixed(1)}cqi`,
              "--r": `${Math.round(noise(k, seed + 2) * 180 - 90)}deg`,
              "--k": k,
              background: k % 3 === 0 ? "var(--ink)" : k % 3 === 1 ? "var(--pop)" : "var(--l2)",
            })}
          />
        );
      })}
    </div>
  );
}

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
  const [sound, setSound] = useState(true);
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

  // music: starts as soon as the browser allows it (it needs one tap or key press on a fresh page load)
  const music = useRef<Music | null>(null);
  useEffect(() => {
    const m = (music.current = new Music());
    try {
      if (localStorage.getItem("gw-sound") === "off") {
        setSound(false);
        m.setMuted(true);
      }
    } catch {}
    m.start();
    const wake = () => m.start();
    window.addEventListener("pointerdown", wake);
    window.addEventListener("keydown", wake);
    return () => {
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
      m.stop();
    };
  }, []);
  useEffect(() => music.current?.setSection(i), [i]);
  useEffect(() => music.current?.hold(paused), [paused]);
  function toggleSound() {
    const on = !sound;
    setSound(on);
    music.current?.setMuted(!on);
    try {
      localStorage.setItem("gw-sound", on ? "on" : "off");
    } catch {}
  }

  // hold to pause: only a press longer than a tap counts, and letting go of a hold doesn't also skip
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wasHeld = useRef(false);
  const press = () => {
    wasHeld.current = false;
    if (iRef.current >= last) return;
    holdTimer.current = setTimeout(() => {
      wasHeld.current = true;
      setPaused(true);
    }, 220);
  };
  const release = () => {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    setPaused(false);
  };
  const tap = (fn: () => void) => () => {
    if (!wasHeld.current) fn();
  };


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

  // a fingerprint of the numbers on the card, so a saved copy of the image is never reused after they change
  const stamp = useMemo(() => {
    const text = JSON.stringify([s.totalContributions, s.longestStreak, s.activeDays, s.stars, s.topLanguages, s.persona.title]);
    let h = 0;
    for (let n = 0; n < text.length; n++) h = (h * 31 + text.charCodeAt(n)) >>> 0;
    return h.toString(36);
  }, [s]);
  const cardUrl = (st: CardStyle) => {
    const q = new URLSearchParams({ u: s.login, year: String(s.year), theme: String(themeId), style: st, format: "story", v: stamp });
    if (mock) q.set("mock", "1");
    return `/og?${q}`;
  };
  const pq = new URLSearchParams({ u: s.login, theme: String(themeId), style });
  if (mock) pq.set("mock", "1");
  const pageUrl = `/${s.year}?${pq}`;

  // the card carousel: the layout in the middle is the one that gets saved or shared
  const reel = useRef<HTMLDivElement>(null);
  function onReelScroll() {
    const el = reel.current;
    if (!el) return;
    const mid = el.scrollLeft + el.clientWidth / 2;
    const centre = (n: Element) => (n as HTMLElement).offsetLeft + (n as HTMLElement).offsetWidth / 2;
    let best = 0;
    [...el.children].forEach((c, k) => {
      if (Math.abs(centre(c) - mid) < Math.abs(centre(el.children[best]) - mid)) best = k;
    });
    if (STYLES[best] !== style) setStyle(STYLES[best]);
  }
  function pickStyle(st: CardStyle) {
    const el = reel.current;
    const node = el?.children[STYLES.indexOf(st)] as HTMLElement | undefined;
    if (el && node) el.scrollTo({ left: node.offsetLeft + node.offsetWidth / 2 - el.clientWidth / 2, behavior: "smooth" });
  }
  const onShare = i === last;
  useEffect(() => {
    if (onShare) pickStyle(style);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onShare]);

  async function share() {
    const url = location.origin + pageUrl;
    const text = `${plural(s.totalContributions, "contribution")} on GitHub in ${s.year}, longest streak ${plural(s.longestStreak, "day")}.`;
    try {
      // share the picture itself where the phone allows it, otherwise the link
      const blob = await (await fetch(cardUrl(style))).blob();
      const file = new File([blob], `${s.login}-${s.year}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], text: `${text} ${url}` });
      if (navigator.share) return await navigator.share({ title: `${s.year} on GitHub`, text, url });
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  const themeAt = (k: number) => (k < last ? slides[k].theme : theme);
  const current = themeAt(i);

  return (
    <main className="story">
      <div
        className={`stage${paused ? " held" : ""}`}
        style={{ ...vars(current), "--dur": `${DURATION}ms` } as React.CSSProperties}
        onPointerDown={press}
        onPointerUp={release}
        onPointerLeave={release}
        onPointerCancel={release}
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
          <div className="ctl">
            <button className="close" onClick={toggleSound} aria-pressed={sound}>{sound ? "Sound on" : "Sound off"}</button>
            <Link href="/" className="close">Close</Link>
          </div>
        </div>

        {i < last && (
          <>
            <div className="tap left" onClick={tap(prev)} aria-label="Previous" />
            <div className="tap right" onClick={tap(next)} aria-label="Next" />
          </>
        )}

        {i < last ? (
          <section className={`slide${from !== i ? " wipe" : ""}`} key={i} style={vars(current)} aria-live="polite">
            {slides[i].cut && <Cutout seed={i * 7 + 3} pos={slides[i].cut!} />}
            {slides[i].burst && <Burst seed={i} />}
            {slides[i].tease && <Tease text={slides[i].tease!} />}
            <div className={`reveal${slides[i].tease ? "" : " now"}`}>{slides[i].body}</div>
          </section>
        ) : (
          <section className={`slide share${from !== i ? " wipe" : ""}`} key="share" style={vars(current)}>
            <div className="share-top">
              <h2 className="say">Save your {s.year}</h2>
              <span>Swipe for layouts</span>
            </div>
            <div className="reel-cards" ref={reel} onScroll={onReelScroll}>
              {STYLES.map((st) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={st}
                  className={st === style ? "on" : ""}
                  src={cardUrl(st)}
                  alt={`${STYLE_NAMES[st]} card summarising @${s.login}'s ${s.year}`}
                  onClick={() => pickStyle(st)}
                />
              ))}
            </div>
            <div className="dots">
              {STYLES.map((st) => (
                <button key={st} aria-pressed={st === style} aria-label={`${STYLE_NAMES[st]} layout`} onClick={() => pickStyle(st)} />
              ))}
              <span>{STYLE_NAMES[style]}</span>
            </div>
            <div className="swatches">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  className="swatch"
                  style={{ background: t.bg }}
                  aria-pressed={t.id === themeId}
                  onClick={() => setThemeId(t.id)}
                  title={t.name}
                  aria-label={`${t.name} colours`}
                >
                  <i style={{ background: t.pop }} />
                </button>
              ))}
            </div>
            <div className="acts">
              <button className="btn" onClick={share}>{copied ? "Link copied" : "Share"}</button>
              <a className="btn plain" href={cardUrl(style)} download={`${s.login}-${s.year}.png`}>Save image</a>
            </div>
            <div className="after">
              <button onClick={() => go(0)}>Play again</button>
              <Link href={`/vs?a=${s.login}`}>Compare</Link>
              <Link href="/">Make yours</Link>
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
  const k = (n: number) => cssVar({ "--k": n });

  out.push({
    theme: T[0],
    cut: "br",
    body: (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="avatar" src={s.avatarUrl} alt="" />
        <PixelNumber value={String(s.year)} label={String(s.year)} maxCell={16} />
        <h1 className="display" style={fit(`${first}'s year`, 60)}>
          <Letters text={`${first}'s year on GitHub`} />
        </h1>
        <p className="aside">Tap the right side to go forward, the left to go back. Hold to pause.</p>
      </>
    ),
  });

  out.push({
    theme: T[1],
    tease: "First, the big number.",
    body: (
      <>
        <p className="say">This year you made</p>
        <PixelNumber value={fmt(s.totalContributions)} label={fmt(s.totalContributions)} />
        <p className="say">contributions.</p>
        {s.source !== "public" && (
          <ul className="facts">
            <li style={k(0)}><span>Commits</span><b><Count to={s.commits} delay={3100} /></b></li>
            <li style={k(1)}><span>Pull requests</span><b><Count to={s.pullRequests} delay={3200} /></b></li>
            <li style={k(2)}><span>Code reviews</span><b><Count to={s.reviews} delay={3300} /></b></li>
            <li style={k(3)}><span>Issues</span><b><Count to={s.issues} delay={3400} /></b></li>
          </ul>
        )}
      </>
    ),
  });

  out.push({
    theme: T[2],
    tease: "How often did you show up?",
    body: (
      <>
        <p className="say">You showed up on</p>
        <PixelNumber value={String(s.activeDays)} label={String(s.activeDays)} />
        <p className="say">days.</p>
        <div className="cal"><Calendar days={s.days} year={s.year} /></div>
        <p className="aside">
          That&apos;s <b><Count to={Math.round((s.activeDays / Math.max(1, s.days.length)) * 100)} delay={3300} suffix="%" /></b> of the year so far.
        </p>
      </>
    ),
  });

  out.push({
    theme: T[3],
    cut: "br",
    tease: "And your best run?",
    body: (
      <>
        <p className="say">Your longest streak was</p>
        <PixelNumber value={String(s.longestStreak)} label={String(s.longestStreak)} maxCell={30} />
        <p className="say">{s.longestStreak === 1 ? "day." : "days in a row."}</p>
        <div className="run" aria-hidden>
          {Array.from({ length: Math.min(s.longestStreak, 60) }, (_, n) => <i key={n} style={k(n)} />)}
        </div>
        {s.longestStreakStart && s.longestStreakEnd && s.longestStreak > 1 && (
          <p className="aside">It ran from <b>{day(s.longestStreakStart)}</b> to <b>{day(s.longestStreakEnd)}</b>.</p>
        )}
      </>
    ),
  });

  if (s.bestMonth) {
    const max = Math.max(...s.months, 1);
    const name = MONTHS_LONG[s.bestMonth.month];
    out.push({
      theme: T[4],
      tease: "One month stood out.",
      body: (
        <>
          <p className="say soft">Your busiest month was</p>
          <h2 className="display" style={{ ...fit(name), color: "var(--pop)" }}><Letters text={name} /></h2>
          <p className="say soft">with <Count to={s.bestMonth.count} delay={2700} /> contributions.</p>
          <div className="cols" aria-hidden>
            {s.months.map((m, n) => (
              <div key={n}>
                <i className={n === s.bestMonth!.month ? "top" : ""} style={{ height: `${(m / max) * 100}%`, ...k(n) }} />
                <span>{MONTHS[n][0]}</span>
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
    tease: "One day of the week, too.",
    body: (
      <>
        <p className="say soft">You got the most done on</p>
        <h2 className="display" style={fit(WEEKDAYS[wbest] + "s")}><Letters text={WEEKDAYS[wbest] + "s"} /></h2>
        <div className="cols" style={{ height: 130 }} aria-hidden>
          {s.weekdays.map((w, n) => (
            <div key={n}>
              <i className={n === wbest ? "top" : ""} style={{ height: `${(w / wmax) * 100}%`, ...k(n) }} />
              <span>{WEEKDAYS[n].slice(0, 3)}</span>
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
    const basis =
      s.languageBasis === "changes"
        ? "Measured from the lines you changed in a sample of your commits this year. Templates and styles (Blade, HTML, CSS) are not ranked."
        : s.source === "mock"
          ? "Sample data."
          : "Estimated from the code in the repositories you worked on. Template and styling languages (Blade, HTML, CSS) are left out.";
    out.push({
      // this slide takes the colour GitHub uses for your top language
      theme: makeTheme(16, "language", top.color, ink, ink === "#ffffff" ? LANG.JavaScript : "#14110f"),
      tease: s.topLanguages.length > 1 ? "You speak many languages." : "You stuck to one language.",
      body: (
        <>
          <p className="say">{s.topLanguages.length > 1 ? `Your top ${s.topLanguages.length}:` : "Your language:"}</p>
          <div className="first">
            <b>1</b>
            <span><Count to={top.share} delay={2500} suffix="%" /> of your code</span>
            <h2 className="display" style={fit(top.name, 52)}><Letters text={top.name} /></h2>
          </div>
          <ol className="ranks" start={2}>
            {s.topLanguages.slice(1).map((l, n) => (
              <li key={l.name} style={k(n)}>
                <b>{n + 2}</b>
                <span>{l.name}</span>
                <i><Count to={l.share} delay={3000 + n * 130} suffix="%" /></i>
              </li>
            ))}
          </ol>
          <p className="aside">{basis}</p>
        </>
      ),
    });
  }

  out.push({
    theme: T[7],
    cut: "bl",
    tease: "Did anyone notice?",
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
    burst: true,
    tease: `So what kind of year was ${s.year}?`,
    body: (
      <>
        <p className="say soft">If {s.year} had a title, it would be</p>
        <h2 className="display" style={fit(s.persona.title, 82)}><Letters text={s.persona.title} /></h2>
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
      {Array.from({ length: offset }, (_, n) => <i key={`p${n}`} data-l="x" />)}
      {days.map((d, n) => (
        <i key={d.date} data-l={level(d.count)} style={cssVar({ "--c": Math.floor((offset + n) / 7) })} />
      ))}
    </div>
  );
}
