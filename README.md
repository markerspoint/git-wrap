# git wrapped

A year of GitHub contributions, played back as a tappable story, for any username. Inspired by git-wrapped.com.

Each slide is a flat, full-bleed colour pair taken from the colours GitHub uses for languages (TypeScript blue, JavaScript yellow, HTML orange, CSS purple…), with a colour wipe between slides. Big numbers are drawn in contribution-graph cells, the language slide takes the colour of your top language, and the type is Mona Sans.

## Features

- **Story mode** (`/2026?u=<username>`): auto‑advancing slides with progress bars. Tap right/left to skip, hold to pause, arrow keys on desktop.
  - Total contributions + breakdown (commits, PRs, issues, reviews)
  - Active days + contribution heatmap
  - Longest streak (with dates)
  - Best month (bar chart)
  - Favourite weekday + biggest single day
  - Top languages
  - Stars earned + MVP repo
  - A one-line title for the year (e.g. "Streak keeper", "Weekend builder"), backed by the stat that earned it
- **Save and share**: the last slide is a swipeable set of tall 1080×1920 cards in three layouts (Bento, List, Grid) and five colours. "Share" sends the picture itself where the phone supports it; "Save image" downloads it. `/og?format=story` renders the tall card, and plain `/og` renders the wide 1200×630 one used for link previews.
- **Compare** (`/vs?a=<user>&b=<user>`): compare two devs' contributions, commits, streaks, active days, PRs, stars and followers.
- **Demo mode**: add `&mock=1` to any URL for generated data (no API calls).
- **Past years**: `/2025?u=<username>` works for any year from 2008 on.
- **JSON API**: `/api/wrapped?u=<username>&year=2026`.

## Music and motion

The story plays an upbeat, major-key synthesised groove (124 bpm, D–A–Bm–G) made with the Web Audio API (`lib/music.ts`), so there are no audio files and nothing to license. It adds a layer on each slide and plays a fill on every slide change. Browsers only allow sound after a tap or key press, so on a direct link the music starts with the first tap. "Sound on / Sound off" in the top bar mutes it and remembers the choice.

Each slide opens with a one-line question, then reveals its parts in time with the beat: numbers pop in cell by cell, the calendar fills week by week, bars rise, figures count up.

## How the top language is worked out

With a `GITHUB_TOKEN`: for the ten repositories you committed to most, the app takes a spread of up to eight of your own commits from the year and measures which languages the changed lines were in (by file extension, skipping lock files, bundles and vendored code). Template and styling files (Blade, HTML, CSS) are not ranked, so the slide answers "which programming language". Each sampled commit counts the same, and each repository is weighted by how many commits you made there. This costs up to about 90 extra API calls per person; commit details are cached for 30 days.

Repositories outside that top ten, or where sampling fails, are estimated instead from the mix of code in the repository, with template and styling languages (Blade, HTML, CSS) left out, because repository contents say what is there, not what you wrote.

Without a token: the amount of code, by language, in the public repositories you pushed to this year.

Private repositories only count if the token can read them (a classic token with the `repo` scope, and then only for the token's owner).

## Getting started

```bash
npm install
cp .env.example .env.local   # then paste a GitHub token
npm run dev
```

Open http://localhost:3000.

### GitHub token

Set `GITHUB_TOKEN` to a GitHub personal access token. It doesn't need any scopes, because the app reads public data only. With the token, the app uses the GraphQL API to get the full commit, PR, issue and review breakdown.

Without the token, the app falls back to the public contribution calendar and the unauthenticated REST API. That fallback gives total contributions only and is limited to 60 requests per hour.

## Deploy

Works out of the box on Vercel (or any Node host): import the repo, add `GITHUB_TOKEN` as an environment variable, deploy. Responses are cached for an hour.

## Stack

Next.js 15 (App Router), React 19, TypeScript, `next/og` for share images, Mona Sans via Fontsource, plain CSS.

```
app/
  page.tsx            landing
  [year]/page.tsx     story for a user/year
  vs/page.tsx         compare two accounts
  og/route.tsx        share images: tall cards (lib/card.tsx) and wide link previews
  api/wrapped/        JSON stats
components/Story.tsx  slides, autoplay, save/share UI
components/Cells.tsx  numbers drawn in contribution cells
lib/pixels.ts         5×7 digit glyphs, hero grid
lib/github.ts         GraphQL + public fallback + mock + derived stats
lib/themes.ts         colours, card styles
```

Not affiliated with GitHub.
