# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: app.spec.ts >> Color Clash E2E Journeys >> navigates to Play Online page with accessible controls and match timer options
- Location: e2e\app.spec.ts:87:3

# Error details

```
Error: expect(received).toEqual(expected) // deep equality

- Expected  -   1
+ Received  + 430

- Array []
+ Array [
+   Object {
+     "description": "Ensure every form element has a label",
+     "help": "Form elements must have labels",
+     "helpUrl": "https://dequeuniversity.com/rules/axe/4.14/label?application=playwright",
+     "id": "label",
+     "impact": "critical",
+     "nodes": Array [
+       Object {
+         "all": Array [],
+         "any": Array [
+           Object {
+             "data": null,
+             "id": "implicit-label",
+             "impact": "critical",
+             "message": "Element does not have an implicit (wrapped) <label>",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": null,
+             "id": "explicit-label",
+             "impact": "critical",
+             "message": "Element does not have an explicit <label>",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": null,
+             "id": "aria-label",
+             "impact": "critical",
+             "message": "aria-label attribute does not exist or is empty",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": null,
+             "id": "aria-labelledby",
+             "impact": "critical",
+             "message": "aria-labelledby attribute does not exist, references elements that do not exist or references elements that are empty",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": Object {
+               "messageKey": "noAttr",
+             },
+             "id": "non-empty-title",
+             "impact": "critical",
+             "message": "Element has no title attribute",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": Object {
+               "messageKey": "noAttr",
+             },
+             "id": "non-empty-placeholder",
+             "impact": "critical",
+             "message": "Element has no placeholder attribute",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": null,
+             "id": "presentational-role",
+             "impact": "critical",
+             "message": "Element's default semantics were not overridden with role=\"none\" or role=\"presentation\"",
+             "relatedNodes": Array [],
+           },
+         ],
+         "failureSummary": "Fix any of the following:
+   Element does not have an implicit (wrapped) <label>
+   Element does not have an explicit <label>
+   aria-label attribute does not exist or is empty
+   aria-labelledby attribute does not exist, references elements that do not exist or references elements that are empty
+   Element has no title attribute
+   Element has no placeholder attribute
+   Element's default semantics were not overridden with role=\"none\" or role=\"presentation\"",
+         "html": "<input type=\"text\" maxlength=\"24\" class=\"w-full min-h-[42px] rounded-xl border border-white/15 bg-slate-950 px-3 text-sm text-white\" value=\"Player 1\">",
+         "impact": "critical",
+         "none": Array [],
+         "target": Array [
+           "input[maxlength=\"24\"]",
+         ],
+       },
+     ],
+     "tags": Array [
+       "cat.forms",
+       "wcag2a",
+       "wcag412",
+       "section508",
+       "section508.22.n",
+       "TTv5",
+       "TT5.c",
+       "EN-301-549",
+       "EN-9.4.1.2",
+       "ACT",
+       "RGAAv4",
+       "RGAA-11.1.1",
+     ],
+   },
+   Object {
+     "description": "Ensure select element has an accessible name",
+     "help": "Select element must have an accessible name",
+     "helpUrl": "https://dequeuniversity.com/rules/axe/4.14/select-name?application=playwright",
+     "id": "select-name",
+     "impact": "critical",
+     "nodes": Array [
+       Object {
+         "all": Array [],
+         "any": Array [
+           Object {
+             "data": null,
+             "id": "implicit-label",
+             "impact": "critical",
+             "message": "Element does not have an implicit (wrapped) <label>",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": null,
+             "id": "explicit-label",
+             "impact": "critical",
+             "message": "Element does not have an explicit <label>",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": null,
+             "id": "aria-label",
+             "impact": "critical",
+             "message": "aria-label attribute does not exist or is empty",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": null,
+             "id": "aria-labelledby",
+             "impact": "critical",
+             "message": "aria-labelledby attribute does not exist, references elements that do not exist or references elements that are empty",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": Object {
+               "messageKey": "noAttr",
+             },
+             "id": "non-empty-title",
+             "impact": "critical",
+             "message": "Element has no title attribute",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": null,
+             "id": "presentational-role",
+             "impact": "critical",
+             "message": "Element's default semantics were not overridden with role=\"none\" or role=\"presentation\"",
+             "relatedNodes": Array [],
+           },
+         ],
+         "failureSummary": "Fix any of the following:
+   Element does not have an implicit (wrapped) <label>
+   Element does not have an explicit <label>
+   aria-label attribute does not exist or is empty
+   aria-labelledby attribute does not exist, references elements that do not exist or references elements that are empty
+   Element has no title attribute
+   Element's default semantics were not overridden with role=\"none\" or role=\"presentation\"",
+         "html": "<select class=\"min-h-[42px] rounded-xl border border-white/15 bg-slate-950 px-3 text-xs text-white\">",
+         "impact": "critical",
+         "none": Array [],
+         "target": Array [
+           ".bg-slate-900\\/75 > div:nth-child(3) > select",
+         ],
+       },
+       Object {
+         "all": Array [],
+         "any": Array [
+           Object {
+             "data": null,
+             "id": "implicit-label",
+             "impact": "critical",
+             "message": "Element does not have an implicit (wrapped) <label>",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": null,
+             "id": "explicit-label",
+             "impact": "critical",
+             "message": "Element does not have an explicit <label>",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": null,
+             "id": "aria-label",
+             "impact": "critical",
+             "message": "aria-label attribute does not exist or is empty",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": null,
+             "id": "aria-labelledby",
+             "impact": "critical",
+             "message": "aria-labelledby attribute does not exist, references elements that do not exist or references elements that are empty",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": Object {
+               "messageKey": "noAttr",
+             },
+             "id": "non-empty-title",
+             "impact": "critical",
+             "message": "Element has no title attribute",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": null,
+             "id": "presentational-role",
+             "impact": "critical",
+             "message": "Element's default semantics were not overridden with role=\"none\" or role=\"presentation\"",
+             "relatedNodes": Array [],
+           },
+         ],
+         "failureSummary": "Fix any of the following:
+   Element does not have an implicit (wrapped) <label>
+   Element does not have an explicit <label>
+   aria-label attribute does not exist or is empty
+   aria-labelledby attribute does not exist, references elements that do not exist or references elements that are empty
+   Element has no title attribute
+   Element's default semantics were not overridden with role=\"none\" or role=\"presentation\"",
+         "html": "<select class=\"w-full min-h-[42px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white\">",
+         "impact": "critical",
+         "none": Array [],
+         "target": Array [
+           "div:nth-child(1) > select",
+         ],
+       },
+       Object {
+         "all": Array [],
+         "any": Array [
+           Object {
+             "data": null,
+             "id": "implicit-label",
+             "impact": "critical",
+             "message": "Element does not have an implicit (wrapped) <label>",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": null,
+             "id": "explicit-label",
+             "impact": "critical",
+             "message": "Element does not have an explicit <label>",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": null,
+             "id": "aria-label",
+             "impact": "critical",
+             "message": "aria-label attribute does not exist or is empty",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": null,
+             "id": "aria-labelledby",
+             "impact": "critical",
+             "message": "aria-labelledby attribute does not exist, references elements that do not exist or references elements that are empty",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": Object {
+               "messageKey": "noAttr",
+             },
+             "id": "non-empty-title",
+             "impact": "critical",
+             "message": "Element has no title attribute",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": null,
+             "id": "presentational-role",
+             "impact": "critical",
+             "message": "Element's default semantics were not overridden with role=\"none\" or role=\"presentation\"",
+             "relatedNodes": Array [],
+           },
+         ],
+         "failureSummary": "Fix any of the following:
+   Element does not have an implicit (wrapped) <label>
+   Element does not have an explicit <label>
+   aria-label attribute does not exist or is empty
+   aria-labelledby attribute does not exist, references elements that do not exist or references elements that are empty
+   Element has no title attribute
+   Element's default semantics were not overridden with role=\"none\" or role=\"presentation\"",
+         "html": "<select class=\"w-full min-h-[42px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white\"><option value=\"single_round\">Single Round</option><option value=\"fixed_rounds\">Fixed Rounds (3)</option><option value=\"official_500\">Official 500 Points</option></select>",
+         "impact": "critical",
+         "none": Array [],
+         "target": Array [
+           "div:nth-child(2) > select",
+         ],
+       },
+       Object {
+         "all": Array [],
+         "any": Array [
+           Object {
+             "data": null,
+             "id": "implicit-label",
+             "impact": "critical",
+             "message": "Element does not have an implicit (wrapped) <label>",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": null,
+             "id": "explicit-label",
+             "impact": "critical",
+             "message": "Element does not have an explicit <label>",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": null,
+             "id": "aria-label",
+             "impact": "critical",
+             "message": "aria-label attribute does not exist or is empty",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": null,
+             "id": "aria-labelledby",
+             "impact": "critical",
+             "message": "aria-labelledby attribute does not exist, references elements that do not exist or references elements that are empty",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": Object {
+               "messageKey": "noAttr",
+             },
+             "id": "non-empty-title",
+             "impact": "critical",
+             "message": "Element has no title attribute",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": null,
+             "id": "presentational-role",
+             "impact": "critical",
+             "message": "Element's default semantics were not overridden with role=\"none\" or role=\"presentation\"",
+             "relatedNodes": Array [],
+           },
+         ],
+         "failureSummary": "Fix any of the following:
+   Element does not have an implicit (wrapped) <label>
+   Element does not have an explicit <label>
+   aria-label attribute does not exist or is empty
+   aria-labelledby attribute does not exist, references elements that do not exist or references elements that are empty
+   Element has no title attribute
+   Element's default semantics were not overridden with role=\"none\" or role=\"presentation\"",
+         "html": "<select class=\"w-full min-h-[42px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white\">",
+         "impact": "critical",
+         "none": Array [],
+         "target": Array [
+           ".sm\\:grid-cols-2 > div:nth-child(3) > select",
+         ],
+       },
+       Object {
+         "all": Array [],
+         "any": Array [
+           Object {
+             "data": null,
+             "id": "implicit-label",
+             "impact": "critical",
+             "message": "Element does not have an implicit (wrapped) <label>",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": null,
+             "id": "explicit-label",
+             "impact": "critical",
+             "message": "Element does not have an explicit <label>",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": null,
+             "id": "aria-label",
+             "impact": "critical",
+             "message": "aria-label attribute does not exist or is empty",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": null,
+             "id": "aria-labelledby",
+             "impact": "critical",
+             "message": "aria-labelledby attribute does not exist, references elements that do not exist or references elements that are empty",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": Object {
+               "messageKey": "noAttr",
+             },
+             "id": "non-empty-title",
+             "impact": "critical",
+             "message": "Element has no title attribute",
+             "relatedNodes": Array [],
+           },
+           Object {
+             "data": null,
+             "id": "presentational-role",
+             "impact": "critical",
+             "message": "Element's default semantics were not overridden with role=\"none\" or role=\"presentation\"",
+             "relatedNodes": Array [],
+           },
+         ],
+         "failureSummary": "Fix any of the following:
+   Element does not have an implicit (wrapped) <label>
+   Element does not have an explicit <label>
+   aria-label attribute does not exist or is empty
+   aria-labelledby attribute does not exist, references elements that do not exist or references elements that are empty
+   Element has no title attribute
+   Element's default semantics were not overridden with role=\"none\" or role=\"presentation\"",
+         "html": "<select class=\"w-full min-h-[42px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white\">",
+         "impact": "critical",
+         "none": Array [],
+         "target": Array [
+           "div:nth-child(4) > select",
+         ],
+       },
+     ],
+     "tags": Array [
+       "cat.forms",
+       "wcag2a",
+       "wcag412",
+       "section508",
+       "section508.22.n",
+       "TTv5",
+       "TT5.c",
+       "EN-301-549",
+       "EN-9.4.1.2",
+       "ACT",
+       "RGAAv4",
+       "RGAA-11.1.1",
+     ],
+   },
+ ]
```

# Page snapshot

```yaml
- generic [ref=e3]:
  - banner [ref=e4]:
    - generic [ref=e5]:
      - link "Color Clash" [ref=e6] [cursor=pointer]:
        - /url: /
      - navigation "Primary navigation" [ref=e8]:
        - link "Home" [ref=e9] [cursor=pointer]:
          - /url: /
        - link "Play" [ref=e14] [cursor=pointer]:
          - /url: /play
        - link "Play Online" [ref=e18] [cursor=pointer]:
          - /url: ""
        - link "Saved Games" [ref=e26] [cursor=pointer]:
          - /url: /saved-games
        - link "Leaderboard" [ref=e32] [cursor=pointer]:
          - /url: /leaderboard
        - link "Achievements" [ref=e40] [cursor=pointer]:
          - /url: /achievements
        - link "Daily Challenges" [ref=e45] [cursor=pointer]:
          - /url: /challenges
        - link "How to Play" [ref=e49] [cursor=pointer]:
          - /url: /how-to-play
        - link "Settings" [ref=e53] [cursor=pointer]:
          - /url: /settings
      - generic [ref=e58]:
        - link "Notifications" [ref=e59] [cursor=pointer]:
          - /url: /notifications
        - link "Player 1 (Profiles)" [ref=e63] [cursor=pointer]:
          - /url: /profiles
          - img "Player 1 avatar" [ref=e64]:
            - generic [aria-hidden] [ref=e65]: 🦊
          - generic [ref=e66]: Player 1
  - main [ref=e67]:
    - generic [ref=e68]:
      - generic [ref=e69]:
        - heading "Play Online with Friends" [level=1] [ref=e70]
        - paragraph [ref=e80]:
          - strong [ref=e81]: "Private Room Play:"
          - text: Share your room code so friends can join live from their own devices—no account or sign-up needed. Each player sees only their own cards, and the host's device runs the live match.
      - generic [ref=e82]:
        - img "Player 1 avatar" [ref=e83]:
          - generic [aria-hidden] [ref=e84]: 🦊
        - generic [ref=e85]:
          - generic [ref=e86]: Your Display Name
          - textbox [ref=e87]: Player 1
        - generic [ref=e88]:
          - generic [ref=e89]: Avatar
          - combobox [ref=e90]:
            - option "🦊 Crimson Fox" [selected]
            - option "🦉 Midnight Owl"
            - option "🐉 Jade Dragon"
            - option "⚡ Solar Bolt"
            - option "🐺 Shadow Wolf"
            - option "🔥 Ember Phoenix"
            - option "🌟 Nova Star"
            - option "🦈 Ocean Shark"
            - option "🦁 Royal Lion"
            - option "🐼 Zen Panda"
            - option "🐱 Cyber Cat"
            - option "🦅 Storm Eagle"
            - option "🤖 Pixel Bot"
            - option "👾 Orbit Visitor"
            - option "👑 Ace Crown"
            - option "☄️ Frost Comet"
            - option "🐯 Blaze Tiger"
            - option "🦄 Prism Spark"
            - option "🐙 Deep Kraken"
            - option "🪶 Raven Wing"
            - option "🛡️ Titan Shield"
            - option "💎 Ruby Gem"
            - option "🌙 Luna Crescent"
            - option "🍀 Lucky Clover"
      - generic [ref=e91]:
        - generic [ref=e92]:
          - heading "Create Room" [level=2] [ref=e93]
          - generic [ref=e99]:
            - generic [ref=e100]:
              - generic [ref=e101]: Max Players
              - combobox [ref=e102]:
                - option "2 Players"
                - option "3 Players"
                - option "4 Players" [selected]
                - option "5 Players"
                - option "6 Players"
                - option "7 Players"
                - option "8 Players"
            - generic [ref=e103]:
              - generic [ref=e104]: Match Format
              - combobox [ref=e105]:
                - option "Single Round" [selected]
                - option "Fixed Rounds (3)"
                - option "Official 500 Points"
            - generic [ref=e106]:
              - generic [ref=e107]: Match Time Limit
              - combobox [ref=e108]:
                - option "No Time Limit" [selected]
                - option "5 minutes"
                - option "10 minutes"
                - option "15 minutes"
                - option "30 minutes"
            - generic [ref=e109]:
              - generic [ref=e110]: Turn Timer
              - combobox [ref=e111]:
                - option "Unlimited"
                - option "15s"
                - option "30s" [selected]
                - option "45s"
                - option "60s"
                - option "90s"
          - generic [ref=e112]:
            - generic [ref=e113] [cursor=pointer]:
              - generic [ref=e114]: Fill empty seats with AI bots
              - checkbox "Fill empty seats with AI bots" [ref=e115]
            - generic [ref=e116] [cursor=pointer]:
              - generic [ref=e117]: Enable +2 Stacking & 7–0 House Rules
              - checkbox "Enable +2 Stacking & 7–0 House Rules" [ref=e118]
          - button "Create Online Room" [ref=e119] [cursor=pointer]
        - generic [ref=e120]:
          - generic [ref=e121]:
            - heading "Join with Room Code" [level=2] [ref=e122]
            - paragraph [ref=e126]: Enter the 6-character code shared by the room host to join the game live.
            - generic [ref=e127]:
              - generic [ref=e128]: Room Code
              - textbox "e.g. K7M9P2" [ref=e129]
          - button "Join Room" [disabled] [ref=e130]
      - button "Connection Settings (Optional) Configure" [ref=e132] [cursor=pointer]:
        - generic [ref=e133]: Connection Settings (Optional)
        - generic [ref=e137]: Configure
  - contentinfo [ref=e138]:
    - generic [ref=e139]:
      - generic [ref=e140]:
        - generic [ref=e141]: Color Clash
        - generic [ref=e142]: •
        - generic [ref=e143]: All profiles, saves, and stats stay safely on this device.
      - generic [ref=e144]:
        - link "How to Play" [ref=e145] [cursor=pointer]:
          - /url: /how-to-play
        - link "Rules" [ref=e146] [cursor=pointer]:
          - /url: /rules
        - link "About" [ref=e147] [cursor=pointer]:
          - /url: /about
        - link "FAQ" [ref=e148] [cursor=pointer]:
          - /url: /faq
        - link "Privacy" [ref=e149] [cursor=pointer]:
          - /url: /privacy
        - link "Terms" [ref=e150] [cursor=pointer]:
          - /url: /terms
```

# Test source

```ts
  1   | import { expect, test } from '@playwright/test';
  2   | import AxeBuilder from '@axe-core/playwright';
  3   | 
  4   | test.describe('Color Clash E2E Journeys', () => {
  5   |   test('loads Home page with zero critical accessibility issues and navigates to How to Play & Tutorial', async ({
  6   |     page,
  7   |   }) => {
  8   |     await page.goto('/');
  9   |     await expect(page.getByRole('heading', { name: 'Color Clash' })).toBeVisible();
  10  | 
  11  |     const axeResults = await new AxeBuilder({ page }).analyze();
  12  |     expect(axeResults.violations).toEqual([]);
  13  | 
  14  |     await page.getByTestId('tutorial-mode-card').click();
  15  |     await expect(page.getByRole('heading', { name: 'Interactive Tutorial' })).toBeVisible();
  16  |     await page.getByRole('button', { name: 'Complete Stage' }).click();
  17  |     await expect(page.getByText('Completed 1 / 20 stages')).toBeVisible();
  18  |   });
  19  | 
  20  |   test('starts Quick Play match, pauses, saves, and resumes after reload', async ({ page }) => {
  21  |     await page.goto('/');
  22  |     await page.getByTestId('quick-play-card').click();
  23  | 
  24  |     await expect(page).toHaveURL(/\/game\/.+/);
  25  |     await expect(page.getByTestId('discard-pile')).toBeVisible();
  26  |     await expect(page.getByTestId('draw-pile-btn')).toBeVisible();
  27  | 
  28  |     const matchUrl = page.url();
  29  | 
  30  |     await page.getByTestId('pause-btn').click();
  31  |     await expect(page.getByTestId('pause-dialog')).toBeVisible();
  32  |     await page.getByRole('button', { name: 'Resume' }).click();
  33  | 
  34  |     // Reload browser and verify auto-saved match recovery
  35  |     await page.reload();
  36  |     await expect(page).toHaveURL(matchUrl);
  37  |     await expect(page.getByTestId('discard-pile')).toBeVisible();
  38  |   });
  39  | 
  40  |   test('configures 8-player Local Pass & Play with privacy handover shield', async ({ page }) => {
  41  |     await page.goto('/play/local');
  42  |     await page.getByTestId('player-count-8').click();
  43  |     await page.getByTestId('start-game-btn').click();
  44  | 
  45  |     await expect(page).toHaveURL(/\/game\/.+/);
  46  |     // Multi-human mode must start behind handover privacy overlay
  47  |     await expect(page.getByTestId('handover-overlay')).toBeVisible();
  48  |     await page.getByTestId('handover-ready-btn').click();
  49  | 
  50  |     // If opening card was Wild, color dialog may appear; otherwise hand is visible
  51  |     const colorDialog = page.getByTestId('color-selection-dialog');
  52  |     if (await colorDialog.isVisible()) {
  53  |       await page.getByTestId('select-color-red').click();
  54  |     }
  55  | 
  56  |     await expect(page.getByTestId('player-hand-cards')).toBeVisible();
  57  |   });
  58  | 
  59  |   test('creates a local profile and switches language to Arabic RTL and back to English', async ({
  60  |     page,
  61  |   }) => {
  62  |     await page.goto('/profiles');
  63  |     await page.getByTestId('create-profile-btn').click();
  64  |     await page.getByTestId('profile-name-input').fill('Champion Sam');
  65  |     await page.getByTestId('save-profile-btn').click();
  66  |     await expect(page.getByRole('link', { name: 'Champion Sam' })).toBeVisible();
  67  | 
  68  |     await page.goto('/settings/language');
  69  |     await page.getByTestId('lang-ar').click();
  70  |     await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  71  | 
  72  |     await page.getByTestId('lang-en').click();
  73  |     await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  74  |   });
  75  | 
  76  |   test('rejects corrupted JSON backup import cleanly', async ({ page }) => {
  77  |     await page.goto('/settings/data');
  78  |     const fileInput = page.locator('input[type="file"]');
  79  |     await fileInput.setInputFiles({
  80  |       name: 'bad-backup.json',
  81  |       mimeType: 'application/json',
  82  |       buffer: Buffer.from('{"invalid": true}'),
  83  |     });
  84  |     await expect(page.getByText('Import Rejected')).toBeVisible();
  85  |   });
  86  | 
  87  |   test('navigates to Play Online page with accessible controls and match timer options', async ({
  88  |     page,
  89  |   }) => {
  90  |     await page.goto('/online');
  91  |     await expect(page.getByRole('heading', { name: /Play Online with Friends/i })).toBeVisible();
  92  |     await expect(page.getByTestId('create-room-btn')).toBeVisible();
  93  |     await expect(page.getByTestId('join-room-btn')).toBeVisible();
  94  |     await expect(page.getByRole('option', { name: '10 minutes' })).toBeAttached();
  95  | 
  96  |     const axeResults = await new AxeBuilder({ page }).analyze();
> 97  |     expect(axeResults.violations).toEqual([]);
      |                                   ^ Error: expect(received).toEqual(expected) // deep equality
  98  |   });
  99  | });
  100 | 
```