// Tall (1080×1920) share cards, drawn with next/og. Three layouts: bento, list, grid.
import { fmt, inkFor, LANG, mix, MONTHS_LONG, WEEKDAYS, type CardStyle, type Theme } from "./themes";
import type { WrappedStats } from "./types";

export const CARD_W = 1080;
export const CARD_H = 1920;

const DARK = "#14110f";
const PAPER = "#f6f3ea";
const PALETTE = [LANG.JavaScript, LANG.Cpp, "#c9b6f5", LANG.HTML, LANG.TypeScript, LANG.Shell];

type P = { s: WrappedStats; t: Theme; host: string };

export function Card({ style, ...p }: P & { style: CardStyle }) {
  return style === "list" ? <List {...p} /> : style === "grid" ? <Grid {...p} /> : <Bento {...p} />;
}

/* ---------- shared pieces ---------- */

const col = { display: "flex", flexDirection: "column" } as const;
const row = { display: "flex", flexDirection: "row" } as const;

function Header({ s, ink, muted, ring }: { s: WrappedStats; ink: string; muted: string; ring: string }) {
  return (
    <div style={{ ...row, alignItems: "center", gap: 36 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={s.avatarUrl} width={200} height={200} style={{ borderRadius: 48, border: `8px solid ${ring}`, background: ring }} alt="" />
      <div style={col}>
        <div style={{ fontSize: 104, fontWeight: 800, letterSpacing: -3, lineHeight: 1, color: ink }}>{`My ${s.year}`}</div>
        <div style={{ fontSize: 36, color: muted, marginTop: 10 }}>{`@${s.login} on GitHub`}</div>
      </div>
    </div>
  );
}

function Footer({ ink, muted, host, marks }: { ink: string; muted: string; host: string; marks: string[] }) {
  return (
    <div style={{ ...row, justifyContent: "space-between", alignItems: "center", fontSize: 30, color: muted }}>
      <div style={{ ...row, alignItems: "center", gap: 14, color: ink, fontWeight: 600 }}>
        <div style={{ ...row, flexWrap: "wrap", width: 30, gap: 4 }}>
          {marks.map((c, k) => <div key={k} style={{ width: 13, height: 13, borderRadius: 2, background: c }} />)}
        </div>
        {"git wrapped"}
      </div>
      <div style={row}>{host}</div>
    </div>
  );
}

function Heat({ s, scale, cell = 15, gap = 3 }: { s: WrappedStats; scale: string[]; cell?: number; gap?: number }) {
  const offset = new Date(Date.UTC(s.year, 0, 1)).getUTCDay();
  const counts = s.days.map((d) => d.count);
  const nz = counts.filter(Boolean).sort((a, b) => a - b);
  const q = (p: number) => nz[Math.floor(p * (nz.length - 1))] ?? 1;
  const [q1, q2, q3] = [q(0.25), q(0.5), q(0.75)];
  const lv = (c: number) => (c === 0 ? 0 : c <= q1 ? 1 : c <= q2 ? 2 : c <= q3 ? 3 : 4);
  const cells: (number | null)[] = [...Array(offset).fill(null), ...counts];
  while (cells.length < 53 * 7) cells.push(0);
  const weeks: (number | null)[][] = [];
  for (let k = 0; k < 53 * 7; k += 7) weeks.push(cells.slice(k, k + 7));
  return (
    <div style={{ ...row, gap }}>
      {weeks.map((w, wi) => (
        <div key={wi} style={{ ...col, gap }}>
          {w.map((c, ci) => (
            <div key={ci} style={{ width: cell, height: cell, borderRadius: 3, background: c === null ? "transparent" : scale[lv(c)] }} />
          ))}
        </div>
      ))}
    </div>
  );
}

const month = (s: WrappedStats) => (s.bestMonth ? MONTHS_LONG[s.bestMonth.month] : "None");
const weekday = (s: WrappedStats) => WEEKDAYS[s.weekdays.indexOf(Math.max(...s.weekdays))];

/* ---------- bento: coloured tiles on black ---------- */

function Tile({ bg, flex = 1, children }: { bg: string; flex?: number; children: React.ReactNode }) {
  return (
    <div style={{ ...col, flex, justifyContent: "space-between", background: bg, color: inkFor(bg), borderRadius: 52, padding: "36px 40px" }}>
      {children}
    </div>
  );
}
const label = { display: "flex", fontSize: 30, fontWeight: 600, opacity: 0.75 } as const;

function Bento({ s, t, host }: P) {
  // the big tile takes the chosen colour; the others take the rest of the palette
  const rest = PALETTE.filter((c) => c !== t.bg);
  const [c1, c2, c3, c4] = rest;
  const mmax = Math.max(...s.months, 1);
  const bigInk = inkFor(t.bg);
  const langColors = [t.bg, c1, c2, c3, c4];
  return (
    <div style={{ ...col, width: CARD_W, height: CARD_H, background: DARK, color: PAPER, fontFamily: "Mona Sans", padding: 48, justifyContent: "space-between" }}>
      <Header s={s} ink={PAPER} muted="#b9b3a6" ring={PAPER} />

      <div style={{ ...row, gap: 24, height: 470 }}>
        <Tile bg={t.bg} flex={1.4}>
          <div style={label}>Contributions</div>
          <div style={{ display: "flex", fontSize: 150, fontWeight: 800, letterSpacing: -5, lineHeight: 1 }}>{fmt(s.totalContributions)}</div>
          <div style={{ ...row, alignItems: "flex-end", gap: 8, height: 100 }}>
            {s.months.map((m, k) => (
              <div key={k} style={{ flex: 1, height: Math.max(8, (m / mmax) * 100), borderRadius: 8, background: bigInk, opacity: s.bestMonth?.month === k ? 1 : 0.35 }} />
            ))}
          </div>
        </Tile>
        <Tile bg={c1}>
          <div style={label}>Longest streak</div>
          <div style={{ display: "flex", fontSize: 150, fontWeight: 800, letterSpacing: -5, lineHeight: 1 }}>{String(s.longestStreak)}</div>
          <div style={{ display: "flex", fontSize: 38, fontWeight: 800 }}>{s.longestStreak === 1 ? "day" : "days in a row"}</div>
        </Tile>
      </div>

      <div style={{ ...row, gap: 24, height: 290 }}>
        <Tile bg={c2} flex={1.25}>
          <div style={label}>Busiest month</div>
          <div style={{ display: "flex", fontSize: 54, fontWeight: 800, letterSpacing: -1 }}>{month(s)}</div>
        </Tile>
        <Tile bg={c3}>
          <div style={label}>Best day</div>
          <div style={{ display: "flex", fontSize: 84, fontWeight: 800, letterSpacing: -2 }}>{weekday(s).slice(0, 3)}</div>
        </Tile>
        <Tile bg={c4}>
          <div style={label}>Stars</div>
          <div style={{ display: "flex", fontSize: 84, fontWeight: 800, letterSpacing: -2 }}>{fmt(s.stars)}</div>
        </Tile>
      </div>

      <div style={{ ...col, gap: 20 }}>
        <div style={{ ...row, justifyContent: "space-between", alignItems: "flex-end" }}>
          <div style={{ display: "flex", fontSize: 30, color: "#b9b3a6", fontWeight: 600 }}>Languages</div>
          <div style={{ display: "flex", fontSize: 56, fontWeight: 800, letterSpacing: -1 }}>{s.topLanguages[0]?.name ?? "None yet"}</div>
        </div>
        <div style={{ ...row, height: 44, borderRadius: 22, overflow: "hidden", background: "#2a2622" }}>
          {s.topLanguages.map((l, k) => <div key={l.name} style={{ width: `${l.share}%`, background: langColors[k % 5] }} />)}
        </div>
        <div style={{ ...row, flexWrap: "wrap", columnGap: 30, rowGap: 10, fontSize: 30 }}>
          {s.topLanguages.map((l, k) => (
            <div key={l.name} style={{ ...row, alignItems: "center", gap: 12 }}>
              <div style={{ width: 24, height: 24, borderRadius: 6, background: langColors[k % 5] }} />
              {`${l.name} ${Math.round(l.share)}%`}
            </div>
          ))}
        </div>
      </div>

      <div style={{ ...row, justifyContent: "space-between", alignItems: "center", border: `3px solid ${PAPER}`, borderRadius: 52, padding: "30px 40px" }}>
        <div style={{ display: "flex", fontSize: 30, color: "#b9b3a6", fontWeight: 600 }}>{`${s.year} title`}</div>
        <div style={{ display: "flex", fontSize: 52, fontWeight: 800, letterSpacing: -1 }}>{s.persona.title}</div>
      </div>

      <Heat s={s} scale={["#2a2622", mix(DARK, t.bg, 0.4), mix(DARK, t.bg, 0.62), mix(DARK, t.bg, 0.82), t.bg]} />
      <Footer ink={PAPER} muted="#b9b3a6" host={host} marks={[t.bg, c1, c2, c3]} />
    </div>
  );
}

/* ---------- list: one flat colour, big numbers down the page ---------- */

function List({ s, t, host }: P) {
  const rows: [string, string][] = [
    ["Contributions", fmt(s.totalContributions)],
    ["Day streak", String(s.longestStreak)],
    ["Active days", fmt(s.activeDays)],
    ["Stars", fmt(s.stars)],
  ];
  return (
    <div style={{ ...col, width: CARD_W, height: CARD_H, background: t.bg, color: t.ink, fontFamily: "Mona Sans", padding: "64px 60px", justifyContent: "space-between" }}>
      <Header s={s} ink={t.ink} muted={t.muted} ring={t.ink} />
      <Heat s={s} scale={t.scale} />
      <div style={{ ...row, gap: 40 }}>
        <div style={{ ...col, flex: 1.1, gap: 10 }}>
          <div style={{ display: "flex", fontSize: 30, color: t.muted, fontWeight: 600, marginBottom: 6 }}>Top languages</div>
          {s.topLanguages.map((l, k) => (
            <div key={l.name} style={{ ...row, alignItems: "baseline", gap: 20 }}>
              <div style={{ display: "flex", fontSize: 30, color: t.muted, width: 26 }}>{String(k + 1)}</div>
              <div style={{ display: "flex", fontSize: 50, fontWeight: 800, letterSpacing: -1 }}>{l.name}</div>
            </div>
          ))}
        </div>
        <div style={{ ...col, flex: 1, gap: 6 }}>
          <div style={{ display: "flex", fontSize: 30, color: t.muted, fontWeight: 600, marginBottom: 6 }}>Busiest month</div>
          <div style={{ display: "flex", fontSize: 50, fontWeight: 800, letterSpacing: -1 }}>{month(s)}</div>
          <div style={{ display: "flex", fontSize: 30, color: t.muted, fontWeight: 600, margin: "26px 0 6px" }}>Best day</div>
          <div style={{ display: "flex", fontSize: 50, fontWeight: 800, letterSpacing: -1 }}>{`${weekday(s)}s`}</div>
        </div>
      </div>
      <div style={col}>
        {rows.map(([k, v]) => (
          <div key={k} style={{ ...row, justifyContent: "space-between", alignItems: "flex-end", borderTop: `3px solid ${t.ink}`, padding: "18px 0 22px" }}>
            <div style={{ display: "flex", fontSize: 32, fontWeight: 600, paddingBottom: 18 }}>{k}</div>
            <div style={{ display: "flex", fontSize: 128, fontWeight: 800, letterSpacing: -4, lineHeight: 1 }}>{v}</div>
          </div>
        ))}
      </div>
      <Footer ink={t.ink} muted={t.muted} host={host} marks={[t.ink, t.scale[2], t.scale[3], t.pop]} />
    </div>
  );
}

/* ---------- grid: eight even tiles ---------- */

function Grid({ s, t, host }: P) {
  const tile = mix(t.bg, t.ink, 0.12);
  const items: [string, string][] = [
    ["Contributions", fmt(s.totalContributions)],
    ["Longest streak", `${s.longestStreak} days`],
    ["Active days", fmt(s.activeDays)],
    ["Busiest month", month(s)],
    ["Best day", weekday(s)],
    ["Stars", fmt(s.stars)],
    ["Top language", s.topLanguages[0]?.name ?? "None yet"],
    [`${s.year} title`, s.persona.title],
  ];
  const pairs = [0, 2, 4, 6].map((k) => items.slice(k, k + 2));
  return (
    <div style={{ ...col, width: CARD_W, height: CARD_H, background: t.bg, color: t.ink, fontFamily: "Mona Sans", padding: "60px 56px", justifyContent: "space-between" }}>
      <Header s={s} ink={t.ink} muted={t.muted} ring={t.pop} />
      <div style={{ ...col, background: tile, borderRadius: 44, padding: "34px 0", alignItems: "center", gap: 22 }}>
        <Heat s={s} scale={t.scale} cell={14} gap={3} />
      </div>
      {pairs.map((pair, r) => (
        <div key={r} style={{ ...row, gap: 24 }}>
          {pair.map(([k, v]) => (
            <div key={k} style={{ ...col, flex: 1, background: tile, borderRadius: 44, padding: "34px 38px", gap: 14, height: 250, justifyContent: "center" }}>
              <div style={{ ...row, alignItems: "center", gap: 14, fontSize: 30, color: t.muted, fontWeight: 600 }}>
                <div style={{ width: 16, height: 16, borderRadius: 4, background: t.pop }} />
                {k}
              </div>
              <div style={{ display: "flex", fontSize: v.length > 12 ? 50 : 66, fontWeight: 800, letterSpacing: -2 }}>{v}</div>
            </div>
          ))}
        </div>
      ))}
      <Footer ink={t.ink} muted={t.muted} host={host} marks={[t.pop, t.scale[2], t.scale[3], t.ink]} />
    </div>
  );
}
