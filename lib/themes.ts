export type Theme = {
  id: number;
  name: string;
  bg: string;
  ink: string;
  /** the colour that pops against bg: lit cells, bars, cut-outs */
  pop: string;
  muted: string;
  rule: string;
  /** contribution scale, level 0 (no activity) → 4 (most), derived from bg/ink/pop */
  scale: [string, string, string, string, string];
};

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (c: number[]) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
export const mix = (a: string, b: string, t: number) => {
  const [x, y] = [hex(a), hex(b)];
  return toHex(x.map((v, i) => v + (y[i] - v) * t));
};
const lum = (h: string) => {
  const [r, g, b] = hex(h).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** Dark or light ink, whichever reads better on bg. */
export const inkFor = (bg: string) => (lum(bg) > 0.22 ? "#14110f" : "#ffffff");

export function makeTheme(id: number, name: string, bg: string, ink: string, pop: string): Theme {
  return {
    id, name, bg, ink, pop,
    muted: mix(bg, ink, 0.78),
    rule: mix(bg, ink, 0.28),
    scale: [mix(bg, ink, 0.14), mix(bg, pop, 0.45), mix(bg, pop, 0.68), mix(bg, pop, 0.86), pop],
  };
}

// GitHub's language colours, each paired with a colour that clashes on purpose.
export const LANG = {
  TypeScript: "#3178c6",
  JavaScript: "#f1e05a",
  HTML: "#e34c26",
  CSS: "#663399",
  Ruby: "#701516",
  Go: "#00add8",
  Shell: "#89e051",
  Cpp: "#f34b7d",
};

/** Share-image themes. */
export const THEMES: Theme[] = [
  makeTheme(0, "TypeScript", LANG.TypeScript, "#ffffff", LANG.JavaScript),
  makeTheme(1, "JavaScript", LANG.JavaScript, "#14110f", LANG.HTML),
  makeTheme(2, "CSS", LANG.CSS, "#ffffff", LANG.Cpp),
  makeTheme(3, "Shell", LANG.Shell, "#0f2408", "#0b3a6e"),
  makeTheme(4, "Ruby", LANG.Ruby, "#ffd9cc", LANG.JavaScript),
];

/** One colour pair per story slide, in order. */
export const SLIDE_THEMES: Theme[] = [
  makeTheme(10, "intro", LANG.JavaScript, "#14110f", LANG.HTML),
  makeTheme(11, "total", LANG.TypeScript, "#ffffff", LANG.JavaScript),
  makeTheme(12, "days", LANG.Shell, "#0f2408", "#0b3a6e"),
  makeTheme(13, "streak", LANG.HTML, "#1c0702", LANG.JavaScript),
  makeTheme(14, "month", LANG.CSS, "#ffffff", LANG.Cpp),
  makeTheme(15, "weekday", LANG.Cpp, "#1f0010", "#ffe14d"),
  makeTheme(16, "language", LANG.TypeScript, "#ffffff", LANG.JavaScript), // replaced by the top language's colour
  makeTheme(17, "stars", LANG.Ruby, "#ffd9cc", LANG.JavaScript),
  makeTheme(18, "title", LANG.Go, "#001a22", LANG.HTML),
];

export const STYLES = ["graph", "number", "summary"] as const;
export type CardStyle = (typeof STYLES)[number];
export const STYLE_NAMES: Record<CardStyle, string> = { graph: "Graph", number: "Big number", summary: "Summary" };

export function getTheme(id: unknown): Theme {
  const n = Number(id);
  return THEMES[Number.isInteger(n) && n >= 0 && n < THEMES.length ? n : 0];
}

export function getStyle(s: unknown): CardStyle {
  return (STYLES as readonly string[]).includes(String(s)) ? (s as CardStyle) : "graph";
}

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const fmt = (n: number) => n.toLocaleString("en-US");
export const plural = (n: number, one: string, many = one + "s") => `${fmt(n)} ${n === 1 ? one : many}`;
