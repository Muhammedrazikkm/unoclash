# UNO Clash — Classic 108-Card Strategy Game

UNO Clash is a complete, production-ready, **100% frontend-only** UNO-style card game built with React, TypeScript, Vite, Tailwind CSS, Zustand, Dexie.js (IndexedDB), Web Workers, Howler.js, i18next, and Vite PWA.

## Key Features

- **Strict Frontend-Only Architecture**: Zero backend servers, zero cloud databases, zero API keys, zero authentication. Runs completely from static files in `dist/` and works offline via Service Worker caching.
- **Complete 108-Card Classic Rules**: Authentic 108-card deck, dealer selection, all opening discard rules, Skip, Reverse, Draw Two, Wild, Wild Draw Four legality & Challenge system, UNO declaration & catching, draw-pile reshuffling, two-player rules, final card penalties, and 500-point / fixed-round / alternative scoring.
- **Game Modes**:
  - Single Player (1–7 AI opponents)
  - Local Multiplayer Pass & Play (2–8 human players with privacy handover shields)
  - Mixed Humans & AI (any 2–8 seat combination)
  - Quick Play & Practice Mode (with hints & move explanations)
  - 20-Stage Interactive Tutorial
- **Intelligent AI Engine**: Easy, Medium, and Hard difficulty levels with 5 personalities (`Balanced`, `Aggressive`, `Defensive`, `Strategic`, `Unpredictable`) running in a Web Worker without inspecting hidden opponent hands or draw-pile order.
- **Optional Custom House Rules**: Draw Two stacking, Wild Draw Four stacking, Mixed stacking policies, Seven–Zero hand transfers, Jump-In, Draw Until Playable, Force Play, No Bluffing, Multiple Identical Number Cards, Custom Starting Hand (3–10), and Rule Compatibility Matrix.
- **Local Persistence & Progression**: Local profiles, custom avatar upload/resizing, auto-saves & manual slots, multi-tab revision safety, JSON backup export/import, match history, local leaderboard, 19 achievements, and deterministic daily challenges.
- **Accessibility & i18n**: WCAG 2.2 AA focus indicators, shape symbols (`● ◆ ▲ ■`) for colorblind accessibility, keyboard shortcuts, reduced motion, and 4 bundled languages (English, Malayalam, Hindi, Arabic RTL).

## Commands

```bash
npm install
npm run dev
npm run lint
npm run typecheck
npm run test
npm run test:e2e
npm run build
npm run preview
```

## Documentation

- [Official Rules & Digital Conventions](./RULES.md)
- [System Architecture](./ARCHITECTURE.md)
- [Static Deployment Guide](./docs/DEPLOYMENT.md)
- [User Guide](./docs/USER_GUIDE.md)
- [Implementation Checklist](./IMPLEMENTATION_CHECKLIST.md)
- [Test Results](./TEST_RESULTS.md)
