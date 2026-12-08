export type Theme = {
  id: number;
  name: string;
  bg: string;
  bg2: string;
  accent: string;
  text: string;
  muted: string;
};

export const THEMES: Theme[] = [
  { id: 0, name: "Ember", bg: "#1a0b06", bg2: "#3d1208", accent: "#ff6a2b", text: "#fff4ec", muted: "#f3b79b" },
  { id: 1, name: "Ocean", bg: "#04111f", bg2: "#0a2b4a", accent: "#38bdf8", text: "#eaf6ff", muted: "#93c5e8" },
  { id: 2, name: "Matrix", bg: "#030f08", bg2: "#08311a", accent: "#39d353", text: "#eafff0", muted: "#8fd8a4" },
  { id: 3, name: "Grape", bg: "#12061f", bg2: "#2e0f4d", accent: "#c084fc", text: "#f7efff", muted: "#c9a8ec" },
  { id: 4, name: "Mono", bg: "#0b0b0b", bg2: "#262626", accent: "#fafafa", text: "#fafafa", muted: "#a3a3a3" },
];

export const STYLES = ["bento", "poster", "headline"] as const;
export type CardStyle = (typeof STYLES)[number];

export function getTheme(id: unknown): Theme {
  const n = Number(id);
  return THEMES[Number.isInteger(n) && n >= 0 && n < THEMES.length ? n : 0];
}

export function getStyle(s: unknown): CardStyle {
  return (STYLES as readonly string[]).includes(String(s)) ? (s as CardStyle) : "bento";
}

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const fmt = (n: number) => n.toLocaleString("en-US");
