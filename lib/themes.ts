export type Theme = {
  id: number;
  name: string;
  bg: string;
  ink: string;
  muted: string;
  rule: string;
  /** contribution scale, level 0 (no activity) → 4 (most) */
  scale: [string, string, string, string, string];
};

// Based on GitHub's own contribution-graph colour schemes.
export const THEMES: Theme[] = [
  { id: 0, name: "Green", bg: "#ffffff", ink: "#1f2328", muted: "#59636e", rule: "#d1d9e0",
    scale: ["#ebedf0", "#9be9a8", "#40c463", "#30a14e", "#216e39"] },
  { id: 1, name: "Halloween", bg: "#ffffff", ink: "#1f2328", muted: "#59636e", rule: "#d1d9e0",
    scale: ["#ebedf0", "#ffee4a", "#ffc501", "#fe9600", "#03001c"] },
  { id: 2, name: "Blue", bg: "#ffffff", ink: "#1f2328", muted: "#59636e", rule: "#d1d9e0",
    scale: ["#ebedf0", "#c0ddf9", "#73b3f3", "#3886e1", "#1b4f91"] },
  { id: 3, name: "Violet", bg: "#ffffff", ink: "#1f2328", muted: "#59636e", rule: "#d1d9e0",
    scale: ["#ebedf0", "#e2c5f7", "#c48ef0", "#9a4fd6", "#5f1f99"] },
  { id: 4, name: "Dark", bg: "#0d1117", ink: "#e6edf3", muted: "#9198a1", rule: "#30363d",
    scale: ["#161b22", "#0e4429", "#006d32", "#26a641", "#39d353"] },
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
