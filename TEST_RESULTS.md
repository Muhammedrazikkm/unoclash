# Test Results — UNO Clash

All checks below were executed against the final codebase after all edits.

## 1. TypeScript & Linting

- **`npm run typecheck` (`tsc --noEmit`)**: Passed with 0 errors.
- **`npm run lint` (`eslint .`)**: Passed with 0 errors (6 non-blocking React hook/refresh warnings).

## 2. Vitest Automated Unit, Property-Based, AI & Accessibility Suite

Command: `npm run test` (`vitest run`)

- **`src/tests/ai.test.ts`**: 3 / 3 tests passed
  - Unique AI bot name assignment
  - Strict `AIObservation` information isolation (no opponent cards or draw-pile order leaked)
  - Legal moves across all 3 difficulties (`easy`, `medium`, `hard`) × 5 personalities
- **`src/tests/engine.unit.test.ts`**: 21 / 21 tests passed
  - Exact 108-card deck & point values
  - Seeded Fisher–Yates shuffle & dealer selection (with tie redraws)
  - Opening Number, Skip, Reverse, Draw Two, Wild, and Wild Draw Four rules
  - Card matching, 2-player Reverse-as-Skip, drawn-card-only restriction, and passing rules
  - Wild Draw Four legality, bluffing, accepted +4, successful challenge (+4 to offender), failed challenge (+6 to challenger), and final Wild Draw Four continuation
  - UNO pre-declaration, catch penalty (+2), reaction window close, discard reshuffling, `restartRound` score restoration, `restartMatch`, save validation & corrupted save rejection
  - House rules (`drawTwoStacking`, `sevenZero`, `multipleCardPlay`) and rule compatibility matrix
  - Official 500-point scoring, alternative lowest-score mode, and stalemate termination
- **`src/tests/engine.property.test.ts`**: 1 / 1 suite passed (140 `fast-check` runs across 2–8 players and `easy` / `medium` / `hard` AI, verifying 108-card conservation, unique IDs, valid turns, valid phases, and zero leaked observation fields on every step)
- **`src/tests/ui.accessibility.test.tsx`**: 3 / 3 tests passed (`axe-core` WCAG checks on `ClashCard`, `HomePage`, and `HowToPlayPage`)
- **Total Vitest**: **4 / 4 test files passed, 28 / 28 tests passed**.

## 3. Production Build & PWA

Command: `npm run build` (`tsc -b && vite build`)

- Compiled `dist/` cleanly in 7.39s (`2038` modules transformed).
- Generated `dist/manifest.webmanifest`, `dist/registerSW.js`, `dist/sw.js`, `dist/workbox-2ff6bd68.js` (59 precached entries, `933.62 KiB`), and `dist/assets/ai.worker-*.js`.

## 4. Playwright End-to-End & Responsive Suite

Command: `npx playwright test --reporter=list` (against `vite preview` build on `127.0.0.1:4173`)

- **`e2e/app.spec.ts`**: 5 / 5 passed
  - Home page + `@axe-core/playwright` zero violations + Tutorial stage completion
  - Quick Play launch, pause/resume, and browser refresh auto-save recovery
  - 8-player Local Pass & Play setup + privacy handover shield (`I'm Ready`)
  - Local profile creation + Arabic RTL (`dir="rtl"`) & English LTR switching
  - Corrupted JSON backup import rejection
- **`e2e/responsive.spec.ts`**: 13 / 13 passed (zero horizontal page overflow on Home & 8-player Arena, visible Draw/Discard/UNO/Draw/Pass controls across `320x568`, `360x640`, `375x667`, `390x844`, `430x932`, mobile landscape `667x375`, `768x1024`, `1024x768`, `1280x720`, `1366x768`, `1440x900`, `1920x1080`, and `2560x1440`).
- **Visual Screenshot Inspection**: Verified rendered screenshots for 8-player Arena at `320x568` (`test-results/arena-8p-320x568.png`) and `1280x720` (`test-results/arena-8p-1280x720.png`).
- **Total Playwright**: **18 / 18 tests passed**.
