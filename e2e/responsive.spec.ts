import { expect, test } from '@playwright/test';

const REQUIRED_VIEWPORTS = [
  { name: '320x568', width: 320, height: 568 },
  { name: '360x640', width: 360, height: 640 },
  { name: '375x667', width: 375, height: 667 },
  { name: '390x844', width: 390, height: 844 },
  { name: '430x932', width: 430, height: 932 },
  { name: 'mobile-landscape-667x375', width: 667, height: 375 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '1024x768', width: 1024, height: 768 },
  { name: '1280x720', width: 1280, height: 720 },
  { name: '1366x768', width: 1366, height: 768 },
  { name: '1440x900', width: 1440, height: 900 },
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '2560x1440', width: 2560, height: 1440 },
];

test.describe('Responsive Layout Verification (All Required Viewports)', () => {
  for (const vp of REQUIRED_VIEWPORTS) {
    test(`Home and 8-player Arena have no horizontal overflow at ${vp.name}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      await page.goto('/');
      await expect(page.getByRole('heading', { name: 'UNO Clash' })).toBeVisible();
      const homeOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(homeOverflow).toBe(false);

      // Start an 8-player single-player game and verify arena ergonomics
      await page.goto('/play/single');
      await page.getByTestId('player-count-8').click();
      await page.getByTestId('start-game-btn').click();
      await expect(page).toHaveURL(/\/game\/.+/);

      // If opening card is Wild for human, pick a color first
      const colorDlg = page.getByTestId('color-selection-dialog');
      if (await colorDlg.isVisible()) {
        await page.getByTestId('select-color-blue').click();
      }

      await expect(page.getByTestId('draw-pile-btn')).toBeVisible();
      await expect(page.getByTestId('discard-pile')).toBeVisible();
      await expect(page.getByTestId('uno-btn')).toBeVisible();
      await expect(page.getByTestId('draw-btn')).toBeVisible();
      await expect(page.getByTestId('pass-btn')).toBeVisible();

      const arenaOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(arenaOverflow).toBe(false);

      if (vp.name === '320x568' || vp.name === '1280x720') {
        await page.screenshot({
          path: `test-results/arena-8p-${vp.name}.png`,
          fullPage: true,
        });
      }
    });
  }
});
