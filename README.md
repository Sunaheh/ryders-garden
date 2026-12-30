# Ryder's Garden

Australian garden web app for a 9-year-old beginner, in the kid-friendly
Explorer look (sky/grass, Sprout the mascot, big rounded cards).

- **Identify** is the front door: point the camera (or pick a gallery
  photo) at a plant, seed packet or loose seeds. Google Gemini
  (`gemini-3.5-flash-lite`, same model as Stratusfaction) returns a
  "probably" identification with visual telltales, what to do with it
  now in Werribee, and expandable sections — its story/history, best
  times, fun facts, growing tips/companions/pests, picking & eating,
  and a job for Ryder. Poisonous/not-edible warnings surface up top;
  loose seeds are honestly capped at "only a guess".
- The Gemini API key is pasted once by a grown-up in Settings and kept
  only in the phone's localStorage under its own key — never in the
  code and never in exported backups. Photos go to Google only when
  identified; the free tier may use submitted content to improve
  Google's products.
- **Plant**: what's good to plant this month (102 curated vegetables,
  fruit, herbs, natives and flowers), month scrubber, category
  filters, and a 7-day weather watch (heat, frost, rain, wind,
  modelled soil temperature).
- **Search**: library search plus iNaturalist identification-only
  results (no invented planting calendars).
- **My garden**: jobs this week, harvest countdowns, planted-date
  editing and bed notes. Identified plants can be added in one tap.
  Each plant can chart its growth: log height (cm), flowers, fruit &
  veg on the plant and picked-today counts (same-day re-logs merge),
  with an inline SVG line/bar chart, summary tiles (tallest, most
  flowers/fruit, total picked, growth since first measure) and a
  deletable log history. Logs live inside each garden entry and ride
  along in export/import backups.
- Planting months are curated for cool-temperate Australia; other
  climate zones are derived and labelled as a general guide.
- Weather from Open-Meteo (modelled forecast).
- Garden data lives in localStorage; export/import JSON backups,
  including backups from the original Ryder's Gardens app.
- Installable PWA, works offline after first load (except
  weather/search/identification). Build marker in the footer: v8.
