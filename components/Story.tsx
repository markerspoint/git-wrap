"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { WrappedStats } from "@/lib/types";
import { fmt, MONTHS, MONTHS_LONG, STYLES, THEMES, WEEKDAYS, type CardStyle } from "@/lib/themes";

const DURATION = 6000;

function useCountUp(target: number, ms = 1400) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      setV(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

function Num({ n }: { n: number }) {
  return <>{fmt(useCountUp(n))}</>;
}

const prettyDate = (d: string) =>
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
  const last = slides.length; // share slide index
  const count = slides.length + 1;

  const next = useCallback(() => setI((x) => Math.min(x + 1, last)), [last]);
  const prev = useCallback(() => setI((x) => Math.max(x - 1, 0)), []);

  // autoplay
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const started = useRef(0);
  const remaining = useRef(DURATION);
  useEffect(() => {
    remaining.current = DURATION;
  }, [i]);
  useEffect(() => {
    if (i >= last || paused) return;
    started.current = Date.now();
    timer.current = setTimeout(next, remaining.current);
    return () => {
      if (timer.current) clearTimeout(timer.current);
      remaining.current = Math.max(0, remaining.current - (Date.now() - started.current));
    };
  }, [i, paused, last, next]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " ") next();
      if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev]);

  const q = new URLSearchParams({ u: s.login, year: String(s.year), theme: String(themeId), style });
  if (mock) q.set("mock", "1");
  const ogUrl = `/og?${q}`;
  const pageQ = new URLSearchParams({ u: s.login, theme: String(themeId), style });
  if (mock) pageQ.set("mock", "1");
  const pageUrl = `/${s.year}?${pageQ}`;

  async function share() {
    const url = location.origin + pageUrl;
    const text = `My ${s.year} on GitHub: ${fmt(s.totalContributions)} contributions, ${s.longestStreak}-day streak 🔥`;
    try {
      if (navigator.share) await navigator.share({ title: "Git Wrapped", text, url });
      else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }
    } catch {}
  }

  const vars = {
    "--t-bg": theme.bg,
    "--t-bg2": theme.bg2,
    "--t-accent": theme.accent,
    "--t-text": theme.text,
    "--t-muted": theme.muted,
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
        <div className="bars">
          {Array.from({ length: count }, (_, k) => (
            <div key={k} className={`bar ${k < i ? "done" : ""} ${k === i ? "active" : ""} ${paused ? "paused" : ""}`}>
              <i key={k === i ? `a${i}` : k} />
            </div>
          ))}
        </div>
        <div className="story-top">
          <div className="who">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.avatarUrl} alt="" />@{s.login} · {s.year}
            {mock && <span className="note">demo</span>}
          </div>
          <Link href="/" className="icon-btn" aria-label="Close">✕</Link>
        </div>

        {i < last && (
          <>
            <div className="tap left" onClick={prev} />
            <div className="tap right" onClick={next} />
          </>
        )}

        {i < last ? (
          <div className="slide" key={i}>
            {slides[i]}
          </div>
        ) : (
          <div className="slide share-slide" key="share">
            <div className="kicker">That&apos;s a wrap</div>
            <h2 className="h">Share your card</h2>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="share-img" src={ogUrl} alt="Your Git Wrapped card" key={ogUrl} />
            <div className="picker">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  className={`swatch ${t.id === themeId ? "on" : ""}`}
                  style={{ background: `linear-gradient(135deg, ${t.accent}, ${t.bg2})` }}
                  onClick={() => setThemeId(t.id)}
                  aria-label={t.name}
                  title={t.name}
                />
              ))}
              <div className="seg" style={{ marginLeft: "auto" }}>
                {STYLES.map((st) => (
                  <button key={st} className={st === style ? "on" : ""} onClick={() => setStyle(st)}>
                    {st}
                  </button>
                ))}
              </div>
            </div>
            <div className="actions">
              <a className="btn" href={ogUrl} download={`git-wrapped-${s.login}-${s.year}.png`}>↓ Download</a>
              <button className="btn" onClick={share}>{copied ? "Copied!" : "↗ Share"}</button>
              <button className="btn ghost" onClick={() => setI(0)}>↺ Replay</button>
              <Link className="btn ghost" href={`/vs?a=${s.login}`}>⚔ Head to head</Link>
            </div>
            {s.source === "public" && (
              <div className="note">Limited mode: add GITHUB_TOKEN on the server for commit/PR breakdowns.</div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}

/* ------------------------------------------------------------------ */

function buildSlides(s: WrappedStats): React.ReactNode[] {
  const out: React.ReactNode[] = [];

  out.push(
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="avatar-xl" src={s.avatarUrl} alt="" />
      <div className="kicker">GitHub Wrapped {s.year}</div>
      <h1 className="h" style={{ fontSize: "clamp(36px, 11vw, 56px)" }}>
        Hey {s.name.split(" ")[0]}.<br />Let&apos;s look back at your {s.year}.
      </h1>
      <p className="p">Tap to skip · hold to pause</p>
    </>,
  );

  out.push(
    <>
      <div className="kicker">This year you made</div>
      <div className="big"><Num n={s.totalContributions} /></div>
      <h2 className="h">contributions</h2>
      {s.source !== "public" ? (
        <div className="chips">
          <div className="chip"><b><Num n={s.commits} /></b><span>commits</span></div>
          <div className="chip"><b><Num n={s.pullRequests} /></b><span>pull requests</span></div>
          <div className="chip"><b><Num n={s.issues} /></b><span>issues</span></div>
          <div className="chip"><b><Num n={s.reviews} /></b><span>reviews</span></div>
        </div>
      ) : (
        <p className="p">Across {s.reposContributedTo} of your repos.</p>
      )}
    </>,
  );

  out.push(
    <>
      <div className="kicker">You showed up on</div>
      <div className="big"><Num n={s.activeDays} /></div>
      <h2 className="h">active days</h2>
      <Calendar days={s.days} year={s.year} />
      <p className="p">That&apos;s {Math.round((s.activeDays / Math.max(1, s.days.length)) * 100)}% of the year so far.</p>
    </>,
  );

  out.push(
    <>
      <div className="kicker">Longest streak</div>
      <div className="big"><Num n={s.longestStreak} /> 🔥</div>
      <h2 className="h">{s.longestStreak === 1 ? "day" : "days"} in a row</h2>
      {s.longestStreakStart && s.longestStreakEnd && (
        <p className="p">From {prettyDate(s.longestStreakStart)} to {prettyDate(s.longestStreakEnd)}. No breaks. No excuses.</p>
      )}
    </>,
  );

  if (s.bestMonth) {
    const max = Math.max(...s.months, 1);
    out.push(
      <>
        <div className="kicker">Best month</div>
        <h2 className="h" style={{ fontSize: "clamp(44px, 14vw, 72px)", color: "var(--t-accent)" }}>
          {MONTHS_LONG[s.bestMonth.month]}
        </h2>
        <p className="p">{fmt(s.bestMonth.count)} contributions in a single month.</p>
        <div className="months">
          {s.months.map((m, k) => (
            <div key={k}>
              <i className={k === s.bestMonth!.month ? "hot" : ""} style={{ height: `${(m / max) * 100}%`, animationDelay: `${k * 40}ms` }} />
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
      <div className="kicker">Your favourite day to code</div>
      <h2 className="h" style={{ fontSize: "clamp(44px, 14vw, 72px)", color: "var(--t-accent)" }}>{WEEKDAYS[wbest]}s</h2>
      <div className="week">
        {s.weekdays.map((w, k) => (
          <div key={k}>
            <i className={k === wbest ? "hot" : ""} style={{ height: `${(w / wmax) * 100}%`, animationDelay: `${k * 50}ms` }} />
            <span>{WEEKDAYS[k].slice(0, 2)}</span>
          </div>
        ))}
      </div>
      {s.bestDay && (
        <p className="p">Biggest single day: <b style={{ color: "var(--t-text)" }}>{prettyDate(s.bestDay.date)}</b> with {s.bestDay.count} contributions.</p>
      )}
    </>,
  );

  if (s.topLanguages.length) {
    out.push(
      <>
        <div className="kicker">You mostly spoke</div>
        <h2 className="h" style={{ fontSize: "clamp(40px, 13vw, 68px)", color: "var(--t-accent)" }}>{s.topLanguages[0].name}</h2>
        <div className="langs">
          {s.topLanguages.map((l, k) => (
            <div className="lang-row" key={l.name}>
              <span>{l.name}</span>
              <span style={{ color: "var(--t-muted)", fontFamily: "var(--mono)", fontSize: 13 }}>{l.share}%</span>
              <div className="track">
                <i style={{ width: `${l.share}%`, background: l.color, animationDelay: `${k * 90}ms` }} />
              </div>
            </div>
          ))}
        </div>
      </>,
    );
  }

  out.push(
    <>
      <div className="kicker">Stars across your repos</div>
      <div className="big"><Num n={s.stars} /> ★</div>
      {s.topRepo ? (
        <>
          <p className="p">Your MVP repo this year:</p>
          <div className="chip">
            <b style={{ fontSize: 20, wordBreak: "break-all" }}>{s.topRepo.name}</b>
            <span>
              {s.topRepo.commits ? `${fmt(s.topRepo.commits)} commits · ` : ""}
              {fmt(s.topRepo.stars)} stars
            </span>
          </div>
        </>
      ) : (
        <p className="p">{fmt(s.followers)} followers keeping an eye on you.</p>
      )}
    </>,
  );

  out.push(
    <>
      <div className="kicker">Your {s.year} developer persona</div>
      <h1 className="h" style={{ fontSize: "clamp(44px, 14vw, 76px)", color: "var(--t-accent)" }}>{s.persona.title}</h1>
      <p className="p" style={{ fontSize: 19 }}>{s.persona.blurb}</p>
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
  const mix = ["10%", "35%", "60%", "80%", "100%"];
  const cells = [...Array(offset).fill(null), ...days];
  return (
    <div className="cal">
      {cells.map((d, k) => (
        <i
          key={k}
          title={d ? `${d.date}: ${d.count}` : undefined}
          style={{
            background: d
              ? `color-mix(in srgb, ${d.count ? "var(--t-accent)" : "var(--t-text)"} ${d.count ? mix[level(d.count)] : "8%"}, transparent)`
              : "transparent",
          }}
        />
      ))}
    </div>
  );
}
