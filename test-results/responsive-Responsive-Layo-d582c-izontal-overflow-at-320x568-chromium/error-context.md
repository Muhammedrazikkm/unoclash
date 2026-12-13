# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: responsive.spec.ts >> Responsive Layout Verification (All Required Viewports) >> Home and 8-player Arena have no horizontal overflow at 320x568
- Location: e2e\responsive.spec.ts:21:5

# Error details

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: false
Received: true
```

# Page snapshot

```yaml
- generic [ref=e3]:
  - banner [ref=e4]:
    - generic [ref=e5]:
      - link "Color Clash" [ref=e6] [cursor=pointer]:
        - /url: ""
      - generic [ref=e8]:
        - link "Notifications" [ref=e9] [cursor=pointer]:
          - /url: notifications
        - link "Player 1 (Profiles)" [ref=e13] [cursor=pointer]:
          - /url: profiles
          - img "Player 1 avatar" [ref=e14]:
            - generic [aria-hidden] [ref=e15]: 🦊
        - button "Toggle navigation menu" [ref=e16] [cursor=pointer]
  - main [ref=e18]:
    - generic [ref=e19]:
      - generic [ref=e22]:
        - generic [ref=e23]: Offline Ready • 100% Local & Private
        - heading "Color Clash" [level=1] [ref=e25]
        - paragraph [ref=e26]: Experience authentic 108-card classic strategy with smart bots, 2–8 player local pass-and-play, live online rooms with shareable codes, and offline play anytime.
        - generic [ref=e27]:
          - button "Quick Play" [ref=e28] [cursor=pointer]
          - link "Player 1 avatar Player 1" [ref=e31] [cursor=pointer]:
            - /url: profiles
            - img "Player 1 avatar" [ref=e32]:
              - generic [aria-hidden] [ref=e33]: 🦊
            - generic [ref=e34]: Player 1
      - region "Choose Your Mode" [ref=e35]:
        - heading "Choose Your Mode" [level=2] [ref=e36]
        - generic [ref=e37]:
          - button [ref=e38] [cursor=pointer]:
            - generic [ref=e44]:
              - heading "Quick Play" [level=3] [ref=e45]
              - paragraph [ref=e46]: Jump straight into a 4-player classic match against Medium AI.
          - link [ref=e47] [cursor=pointer]:
            - /url: play/single
            - generic [ref=e54]:
              - heading "Single Player" [level=3] [ref=e55]
              - paragraph [ref=e56]: Challenge 1 to 7 AI opponents with custom rules and personalities.
          - link [ref=e57] [cursor=pointer]:
            - /url: play/local
            - generic [ref=e66]:
              - heading "Local Pass & Play" [level=3] [ref=e67]
              - paragraph [ref=e68]: Play with 2 to 8 friends on one device with privacy handovers.
          - link [ref=e69] [cursor=pointer]:
            - /url: play/mixed
            - generic [ref=e75]:
              - heading "Mixed Humans & AI" [level=3] [ref=e76]
              - paragraph [ref=e77]: Combine any mix of human players and AI bots up to 8 seats.
          - link [ref=e78] [cursor=pointer]:
            - /url: play/practice
            - generic [ref=e85]:
              - heading "Practice Mode" [level=3] [ref=e86]
              - paragraph [ref=e87]: Learn with live move hints and invalid-card explanations.
          - link [ref=e88] [cursor=pointer]:
            - /url: online
            - generic [ref=e98]:
              - heading "Play Online" [level=3] [ref=e99]
              - paragraph [ref=e100]: Create a private room or join friends live using a short room code.
          - link [ref=e101] [cursor=pointer]:
            - /url: play/tutorial
            - generic [ref=e108]:
              - heading "Interactive Tutorial" [level=3] [ref=e109]
              - paragraph [ref=e110]: Master all 20 classic UNO rules step by step.
      - region "Player progression and tools" [ref=e111]:
        - link "How to Play" [ref=e112] [cursor=pointer]:
          - /url: how-to-play
        - link "Match History" [ref=e116] [cursor=pointer]:
          - /url: history
        - link "Leaderboard" [ref=e122] [cursor=pointer]:
          - /url: leaderboard
        - link "Achievements" [ref=e130] [cursor=pointer]:
          - /url: achievements
        - link "Daily Challenges" [ref=e135] [cursor=pointer]:
          - /url: challenges
        - link "Settings" [ref=e139] [cursor=pointer]:
          - /url: settings
  - contentinfo [ref=e144]:
    - generic [ref=e145]:
      - generic [ref=e146]:
        - generic [ref=e147]: Color Clash
        - generic [ref=e148]: All profiles, saves, and stats stay safely on this device.
      - generic [ref=e149]:
        - link "How to Play" [ref=e150] [cursor=pointer]:
          - /url: how-to-play
        - link "Rules" [ref=e151] [cursor=pointer]:
          - /url: rules
        - link "About" [ref=e152] [cursor=pointer]:
          - /url: about
        - link "FAQ" [ref=e153] [cursor=pointer]:
          - /url: faq
        - link "Privacy" [ref=e154] [cursor=pointer]:
          - /url: privacy
        - link "Terms" [ref=e155] [cursor=pointer]:
          - /url: terms
```

# Test source

```ts
  1  | import { expect, test } from '@playwright/test';
  2  | 
  3  | const REQUIRED_VIEWPORTS = [
  4  |   { name: '320x568', width: 320, height: 568 },
  5  |   { name: '360x640', width: 360, height: 640 },
  6  |   { name: '375x667', width: 375, height: 667 },
  7  |   { name: '390x844', width: 390, height: 844 },
  8  |   { name: '430x932', width: 430, height: 932 },
  9  |   { name: 'mobile-landscape-667x375', width: 667, height: 375 },
  10 |   { name: '768x1024', width: 768, height: 1024 },
  11 |   { name: '1024x768', width: 1024, height: 768 },
  12 |   { name: '1280x720', width: 1280, height: 720 },
  13 |   { name: '1366x768', width: 1366, height: 768 },
  14 |   { name: '1440x900', width: 1440, height: 900 },
  15 |   { name: '1920x1080', width: 1920, height: 1080 },
  16 |   { name: '2560x1440', width: 2560, height: 1440 },
  17 | ];
  18 | 
  19 | test.describe('Responsive Layout Verification (All Required Viewports)', () => {
  20 |   for (const vp of REQUIRED_VIEWPORTS) {
  21 |     test(`Home and 8-player Arena have no horizontal overflow at ${vp.name}`, async ({
  22 |       page,
  23 |     }) => {
  24 |       await page.setViewportSize({ width: vp.width, height: vp.height });
  25 | 
  26 |       await page.goto('/');
  27 |       await expect(page.getByRole('heading', { name: 'Color Clash' })).toBeVisible();
  28 |       const homeOverflow = await page.evaluate(
  29 |         () => document.documentElement.scrollWidth > window.innerWidth
  30 |       );
> 31 |       expect(homeOverflow).toBe(false);
     |                            ^ Error: expect(received).toBe(expected) // Object.is equality
  32 | 
  33 |       // Start an 8-player single-player game and verify arena ergonomics
  34 |       await page.goto('/play/single');
  35 |       await page.getByTestId('player-count-8').click();
  36 |       await page.getByTestId('start-game-btn').click();
  37 |       await expect(page).toHaveURL(/\/game\/.+/);
  38 | 
  39 |       // If opening card is Wild for human, pick a color first
  40 |       const colorDlg = page.getByTestId('color-selection-dialog');
  41 |       if (await colorDlg.isVisible()) {
  42 |         await page.getByTestId('select-color-blue').click();
  43 |       }
  44 | 
  45 |       await expect(page.getByTestId('draw-pile-btn')).toBeVisible();
  46 |       await expect(page.getByTestId('discard-pile')).toBeVisible();
  47 |       await expect(page.getByTestId('uno-btn')).toBeVisible();
  48 |       await expect(page.getByTestId('draw-btn')).toBeVisible();
  49 |       await expect(page.getByTestId('pass-btn')).toBeVisible();
  50 | 
  51 |       const arenaOverflow = await page.evaluate(
  52 |         () => document.documentElement.scrollWidth > window.innerWidth
  53 |       );
  54 |       expect(arenaOverflow).toBe(false);
  55 | 
  56 |       if (vp.name === '320x568' || vp.name === '1280x720') {
  57 |         await page.screenshot({
  58 |           path: `test-results/arena-8p-${vp.name}.png`,
  59 |           fullPage: true,
  60 |         });
  61 |       }
  62 |     });
  63 |   }
  64 | });
  65 | 
```