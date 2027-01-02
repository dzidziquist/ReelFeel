# Roadmap

## v2.1.0 — No login, and Sharing
- **No login**: diaries are saved on the phone and synced through the user's own iCloud. Old accounts are imported once; Supabase is retired when everyone has moved.
- **Instagram story share card**: on diary entry, generate a styled image (poster + title + star rating + emotions + ReelFeel logo) using `react-native-view-shot`, pass to iOS share sheet.

## v2.1.1 — Stats by year
- **Year row in Diary**: stats, calendar and entries for one year.
- Films and shows are counted once each, stats update after a deletion, and the calendar covers 12 months.
- **Rewatches**: recognised automatically when logging, and posters in Diary show "2×".

## v2.2.0 — Discovery & Personalisation
- **Improved recommendations**: explain why a title is recommended ("Because you loved Ne Zha 2")
- **Mood-based discovery**: "Show me something that'll make me feel Joyful"
- **Genre deep-dive**: tap a genre in stats to see all entries in that genre

## v2.3.0 — Stats & Insights
- **Year in review**: annual summary card (total hours, top genres, most-felt emotion, best-rated film)
- **Viewing streaks**: celebrate milestones (10 films, 50 films, 100 films)
- **Comparison over time**: "you watch more TV in winter"

## Infrastructure (any version)
- **Sentry**: crash reporting — flying blind without it post-launch
- **Analytics**: understand drop-off points in the log flow
- **Push notifications**: post-watch log reminder, streak nudge
