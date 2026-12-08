export type Day = { date: string; count: number };

export type Language = { name: string; color: string; share: number };

export type WrappedStats = {
  login: string;
  name: string;
  avatarUrl: string;
  year: number;
  source: "graphql" | "public" | "mock";
  /** "changes": measured from the files the commits touched. "contents": estimated from what is in the repositories. */
  languageBasis?: "changes" | "contents";

  totalContributions: number;
  commits: number;
  pullRequests: number;
  issues: number;
  reviews: number;
  reposContributedTo: number;

  activeDays: number;
  longestStreak: number;
  longestStreakStart: string | null;
  longestStreakEnd: string | null;
  bestDay: Day | null;
  bestMonth: { month: number; count: number } | null;
  months: number[]; // 12 entries
  weekdays: number[]; // 7 entries, Sun..Sat
  days: Day[];

  stars: number;
  followers: number;
  topLanguages: Language[];
  topRepo: { name: string; commits: number; stars: number } | null;
  persona: { title: string; blurb: string };
};
