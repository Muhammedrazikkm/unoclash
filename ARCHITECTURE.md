# UNO Clash — Architecture

## Layer Separation

1. **`src/game-engine/` (Pure Deterministic Engine)**
   - Zero dependencies on React, DOM, IndexedDB, audio, or animations.
   - Explicit state machine (`GamePhase`), centralized validated dispatcher (`dispatchGameAction`), pure action transitions, invariant checker (`validateGameInvariants`), and view isolators (`createAIObservation`, `createPlayerView`).
   - Web Crypto API (`crypto.getRandomValues` with rejection sampling) for unbiased Fisher–Yates shuffling, plus `createSeededRng` for deterministic testing.

2. **`src/ai-engine/` & `src/workers/ai.worker.ts`**
   - Easy, Medium, and Hard AI + 5 personalities operating exclusively on `AIObservation`.
   - Executed off the main thread in a module Web Worker via `aiWorkerService`, with `stateVersion` cancellation and synchronous legal fallback on timeout.

3. **`src/database/` (Dexie.js IndexedDB) & `src/stores/` (Zustand)**
   - Local persistence for profiles, auto-saves, manual slots, match history, stats, achievements, daily challenges, and notifications.
   - `BroadcastChannel` + revision counters coordinate multi-tab saves.
   - Lightweight UI preferences stored in `localStorage`.

4. **`src/components/`, `src/pages/`, `src/themes/`, `src/audio/`, `src/i18n/`**
   - Lazy-loaded React Router routes, original SVG `ClashCard` & `CardBack`, dynamic 2–8 player `DynamicTableLayout` (mobile compact grid + desktop oval table), Howler.js procedural offline sound engine, and bundled EN/ML/HI/AR translations.
   - `vite-plugin-pwa` generates the Service Worker and Web App Manifest for full offline gameplay.
