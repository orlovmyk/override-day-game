# Override Day

**Play:** https://orlovmyk.github.io/override-day-game/

A standalone, API-free browser roguelike set in a dry corporate office (Act 1, OFFICE). Solve office puzzles against the shift clock, earn credits, buy perks and office decor, and try to override the day. Progress is saved in the browser (`localStorage`). Russian and English UI.

Stack: Vite, React, TypeScript, Tailwind CSS.

## Development

```sh
npm ci
npm run dev
npm run build
npm run preview
```

## Deploy

Every push to `main` builds and publishes to GitHub Pages via `.github/workflows/deploy-pages.yml`.

One-time repo setting: Settings → Pages → Source: GitHub Actions.
