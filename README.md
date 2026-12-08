# TOKWRAPPED

A privacy-first TikTok year-in-review experience. React + Vite; exports are parsed locally in the browser with no server upload. Username mode is deliberately limited to an honest public-profile preview: it does not scrape TikTok, access watch history, or claim private analytics.

## Run locally

```sh
npm install
npm run dev
```

## Build

```sh
npm run build
npm run preview
```

## Data handling

The browser reads `.json` and `.txt` TikTok exports (up to 50 MB) in memory. Recognised activity categories are watch history, search history, likes, comments, shares, following and followers. Date-based patterns and approximate sessions are only calculated when records contain timestamps. TikTok exports vary; absent metrics are shown as unavailable rather than inferred. The demo uses fictional sample data and is labelled throughout.

No TikTok credentials or third-party API keys are used. Public-profile metrics currently fall back to unavailable because no official profile API integration is configured.
