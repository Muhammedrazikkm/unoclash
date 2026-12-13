# Implementation Checklist

## Phase 1 — Foundation
- [x] React + Vite + TypeScript strict mode
- [x] Tailwind CSS + ESLint + Prettier
- [x] Modular folder structure & shared types

## Phase 2 — Game Engine
- [x] Complete 108-card deck & Web Crypto Fisher–Yates shuffle
- [x] Dealer selection & all 6 opening discard rules
- [x] Classic rules, Skip, Reverse, Draw Two, Wild, Wild Draw Four & Challenge
- [x] 2-player Reverse/Skip rules, final action penalties, draw-pile exhaustion & stalemate
- [x] UNO declaration, pre-declaration, catch window, and penalties
- [x] Single-round, fixed rounds (2–16), official 500-pt, custom target, & alternative scoring
- [x] Custom House Rules (+2/+4/mixed stacking, 7-0, Jump-In, Draw Until Playable, Force Play, No Bluffing, Multiple Identical Cards, Custom Starting Hand)
- [x] Rule compatibility matrix

## Phase 3 — Game Interface
- [x] Original SVG `ClashCard` & `CardBack` (7 card themes, 7 backs, colorblind symbols)
- [x] Dynamic 2–8 player table layouts (mobile grid + desktop oval)
- [x] Hand sorting, large-hand expanded viewer, drag-and-drop, keyboard navigation
- [x] All game dialogs, handover privacy shield, pause menu, round & match results

## Phase 4 — AI Engine
- [x] Easy, Medium, Hard AI + 5 personalities
- [x] Strict `AIObservation` isolation (no hidden hand/draw-pile inspection)
- [x] Web Worker execution, cancellation on stateVersion/pause/exit, synchronous fallback

## Phase 5 & 6 — Modes & Persistence
- [x] Single-player, Local Pass & Play, Mixed, Quick Play, Practice, 20-stage Tutorial
- [x] Dexie.js IndexedDB tables, auto-save, manual slots, browser refresh recovery, multi-tab coordination
- [x] Profiles, custom avatar upload/resize, match history, local leaderboard, 19 achievements, daily challenges, JSON backup export/import

## Phase 7 & 8 — Experience, Accessibility, i18n, PWA
- [x] Howler.js procedural offline audio & haptics
- [x] 9 Table themes, high contrast, reduced motion, WCAG 2.2 AA labels & keyboard shortcuts
- [x] Bundled i18n: English, Malayalam, Hindi, Arabic (RTL)
- [x] Vite PWA manifest, icons, service worker, offline fallback

## Phase 9 & 10 — Testing & Deployment
- [x] Unit tests (`src/tests/engine.unit.test.ts`, `src/tests/ai.test.ts`)
- [x] Property-based tests (`src/tests/engine.property.test.ts`)
- [x] Accessibility tests (`src/tests/ui.accessibility.test.tsx`)
- [x] Playwright E2E & responsive verification (`e2e/app.spec.ts`, `e2e/responsive.spec.ts`)
- [x] Final production build verification (`dist/` + `sw.js`) & `TEST_RESULTS.md`
