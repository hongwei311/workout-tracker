# 🏋️ Reps — Workout Tracker

A clean, mobile-friendly workout tracker. No accounts, no build step, no backend — just static files. Your data is stored privately in your browser (`localStorage`).

## Features
- **Log workouts** — add exercises, sets, reps, and weight; finish to save.
- **Routines** — save reusable routines (e.g. "Push Day") and start a workout from one tap.
- **Progress charts** — track top weight, total volume, and estimated 1RM per exercise over time.
- **Rest timer** — presets, ±15s, with a sound + vibration when time's up. Reachable from the top bar anytime.

## Run it locally
Just open `index.html` in a browser. Or serve it (recommended, so the timer audio and everything behaves like production):

```bash
# from this folder
python -m http.server 8000
# then visit http://localhost:8000
```

## Put it on the web (free)
The app is plain static files, so any static host works. Pick one:

### Option A — Netlify Drop (no signup needed to try)
1. Go to https://app.netlify.com/drop
2. Drag this entire folder onto the page.
3. You get a live URL instantly. Done.

### Option B — Vercel
```bash
npm i -g vercel
vercel        # follow prompts; it's a static deploy
```

### Option C — GitHub Pages
1. Create a GitHub repo and push these files.
2. Repo → Settings → Pages → Source: `main` branch, `/root`.
3. Your site goes live at `https://<you>.github.io/<repo>/`.

> **Note on data:** workouts are saved per-browser/per-device. The same URL on your phone and laptop will each keep their own data. Add a backend (e.g. Supabase) later if you want login + cross-device sync.

## Files
| File | What it does |
|------|--------------|
| `index.html` | App shell, tab bar, rest-timer modal |
| `styles.css` | All styling (dark theme, mobile-first) |
| `app.js` | All logic: logging, routines, history, charts, timer, storage |
| `netlify.toml` | Tells Netlify it's a no-build static site |
