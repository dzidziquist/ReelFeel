# ReelFeel

A personal movie and TV diary. Log what you watch, rate it, tag how it made you feel, and discover what to watch next — all in one place.

---

## Features

- **Diary** — Log watched films and TV episodes with a date, star rating (0–5), written review, and rewatch flag
- **Emotion tags** — 35 curated emotions across 8 categories (Happy, Sad, Neutral, Surprised, Interested, Afraid, Disgusted, Angry)
- **Library** — Browse everything you've logged, filterable by type, sortable by date or rating
- **Watchlist** — Save titles to watch later; auto-removed when you log them
- **Search** — Full-text TMDB search across movies and TV shows
- **Media detail** — Poster, backdrop, cast, genres, runtime, TMDB rating, streaming providers, and a "Buy Tickets" link for films currently in theatres
- **For You** — Personalised recommendation feed weighted by your highest-rated titles
- **Insights** — Stats snapshot: total films, TV shows, average rating, and watch time
- **Themes** — Dark, light, and system-default

---

## Project layout

```
ReelFeel/
├── mobile/          # Expo React Native app  ← main client
├── frontend/        # React + Vite website (reelfeel.me)
└── supabase/        # Old accounts, kept until everyone has moved (see below)
```

---

## Mobile app

### Tech stack

| Layer | Technology |
|---|---|
| Framework | React Native 0.85 + Expo 56 (Expo Router) |
| Storage | SQLite on the phone (`expo-sqlite`), synced through the user's own iCloud; no login |
| Movie data | TMDB API |
| Styling | React Native StyleSheet (sketch/paint aesthetic) |

### Folder structure

```
mobile/
├── app/
│   ├── (auth)/      # Welcome, and sign-in to bring over an old diary
│   ├── (tabs)/      # Home, diary, search, library, watchlist, profile
│   ├── log.jsx      # Create / edit diary entry
│   └── media/[tmdbId].jsx   # Film & TV detail page
├── components/      # PosterCard, EntryCard, EmotionPicker, StarRating,
│                    # StreamingProviders, ActionSheet, FilterSortBar,
│                    # CalendarHeatmap, TVEpisodeBrowser, SwipeableRow
├── context/         # SetupContext, ThemeContext, TabBarContext
└── lib/
    ├── localStore.js  # The SQLite file everything is saved in
    ├── icloudSync.js  # Keeps devices on the same iCloud matched
    ├── syncMerge.js   # Decides which edit or deletion wins
    ├── queries.js     # Reads and writes the diary, watchlist and profile
    ├── oldAccount.js  # One-time import from an old Supabase account
    ├── supabase.js    # Supabase client, used only by oldAccount.js
    └── tmdb.js        # TMDB API wrapper
```

### Prerequisites

- Node.js ≥ 18
- The Supabase project URL and key (only used to import old diaries)
- An iOS or Android device or simulator with a development build
- A free [TMDB API key](https://developer.themoviedb.org)

### Setup

```bash
cd mobile
npm install
cp .env.example .env
```

Edit `.env`:

```
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
EXPO_PUBLIC_TMDB_API_KEY=your-tmdb-key
```

### Run and test

```bash
cd mobile
npx expo run:ios     # or run:android
npm test             # storage, iCloud sync and old-account import (needs Node 22.15+)
```

---

## Website

React 19 + Vite 8 + Tailwind CSS 4. Landing page, privacy policy, changelog and film link previews. Deployed to Vercel.

```bash
cd frontend
npm install
npm run dev
```

---

## Where data lives

The diary, watchlist and profile are saved in one SQLite file on the phone. There is no account and no server of ours.

### iCloud sync (iPhone)

Each device writes its whole diary to its own file in the app's hidden iCloud folder, reads every other device's file, and merges them. The latest edit wins, and deletions are recorded so they carry over. It syncs on launch, on returning to the app, and 2 seconds after a change. It needs iCloud Drive to be on; without it the app works on that phone alone.

**One-time Apple setup**, before the first build with sync:

1. developer.apple.com → Identifiers → **+** → iCloud Containers → `iCloud.com.reelfeel.app`
2. Identifiers → `com.reelfeel.app` → tick **iCloud** → Configure → pick that container → Save
3. Refresh the signing profile: run `npx eas-cli build -p ios --profile production` once and sign in to Apple when asked. The GitHub workflows cannot do this step.

### Old accounts

Up to version 2.0, diaries were stored in Supabase behind a login. From 2.1, the app copies an old account's diary onto the phone the first time it opens. People who were signed out can sign in once to do the same.

**Keep the Supabase project running until everyone has moved.** That includes the `ensure-media` function, which older app versions need. After that, delete:

- the Supabase project and `supabase/`
- `mobile/lib/oldAccount.js`, `mobile/lib/supabase.js` and `mobile/app/(auth)/`, along with their uses in `SetupContext.jsx`, `_layout.jsx` and `profile.jsx`
- the `EXPO_PUBLIC_SUPABASE_*` variables

---

## Deployment

The website deploys to **Vercel**. The mobile app builds with **EAS Build** (`eas.json`).
