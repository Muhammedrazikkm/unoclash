import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('UNO Clash E2E Journeys', () => {
  test('loads Home page with zero critical accessibility issues and navigates to How to Play & Tutorial', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'UNO Clash' })).toBeVisible();

    const axeResults = await new AxeBuilder({ page }).analyze();
    expect(axeResults.violations).toEqual([]);

    await page.getByTestId('tutorial-mode-card').click();
    await expect(page.getByRole('heading', { name: 'Interactive Tutorial' })).toBeVisible();
    await page.getByRole('button', { name: 'Complete Stage' }).click();
    await expect(page.getByText('Completed 1 / 20 stages')).toBeVisible();
  });

  test('starts Quick Play match, pauses, saves, and resumes after reload', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('quick-play-card').click();

    await expect(page).toHaveURL(/\/game\/.+/);
    await expect(page.getByTestId('discard-pile')).toBeVisible();
    await expect(page.getByTestId('draw-pile-btn')).toBeVisible();

    const matchUrl = page.url();

    await page.getByTestId('pause-btn').click();
    await expect(page.getByTestId('pause-dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Resume' }).click();

    // Reload browser and verify auto-saved match recovery
    await page.reload();
    await expect(page).toHaveURL(matchUrl);
    await expect(page.getByTestId('discard-pile')).toBeVisible();
  });

  test('configures 8-player Local Pass & Play with privacy handover shield', async ({ page }) => {
    await page.goto('/play/local');
    await page.getByTestId('player-count-8').click();
    await page.getByTestId('start-game-btn').click();

    await expect(page).toHaveURL(/\/game\/.+/);
    // Multi-human mode must start behind handover privacy overlay
    await expect(page.getByTestId('handover-overlay')).toBeVisible();
    await page.getByTestId('handover-ready-btn').click();

    // If opening card was Wild, color dialog may appear; otherwise hand is visible
    const colorDialog = page.getByTestId('color-selection-dialog');
    if (await colorDialog.isVisible()) {
      await page.getByTestId('select-color-red').click();
    }

    await expect(page.getByTestId('player-hand-cards')).toBeVisible();
  });

  test('creates a local profile and switches language to Arabic RTL and back to English', async ({
    page,
  }) => {
    await page.goto('/profiles');
    await page.getByTestId('create-profile-btn').click();
    await page.getByTestId('profile-name-input').fill('Champion Sam');
    await page.getByTestId('save-profile-btn').click();
    await expect(page.getByRole('link', { name: 'Champion Sam' })).toBeVisible();

    await page.goto('/settings/language');
    await page.getByTestId('lang-ar').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');

    await page.getByTestId('lang-en').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  });

  test('rejects corrupted JSON backup import cleanly', async ({ page }) => {
    await page.goto('/settings/data');
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: 'bad-backup.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"invalid": true}'),
    });
    await expect(page.getByText('Import Rejected')).toBeVisible();
  });

  test('navigates to Play Online page with accessible controls and match timer options', async ({
    page,
  }) => {
    await page.goto('/online');
    await expect(page.getByRole('heading', { name: /Play Online with Friends/i })).toBeVisible();
    await expect(page.getByTestId('create-room-btn')).toBeVisible();
    await expect(page.getByTestId('join-room-btn')).toBeVisible();
    await expect(page.getByRole('option', { name: '10 minutes' })).toBeAttached();

    const axeResults = await new AxeBuilder({ page }).analyze();
    expect(axeResults.violations).toEqual([]);
  });
});
