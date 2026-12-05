const { test, expect } = require('@playwright/test');

test('all game cards open and return without runtime errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.goto('/');
  await expect(page.locator('.game-card')).toHaveCount(7);

  for (const name of ['Spinner', 'Plink Plonk', 'Blobby', 'Bubbly', 'Rippledrop', 'Drawsound', 'Mirror Drawing']) {
    await page.getByRole('button', { name: `Open ${name}` }).click();
    await expect(page.locator('.stage-header h2')).toHaveText(name);
    await page.getByRole('button', { name: `Close ${name}` }).click();
  }

  await page.getByRole('button', { name: 'Open Spinner' }).click();
  await page.getByRole('button', { name: 'SPIN', exact: true }).click();
  await page.waitForTimeout(2800);
  await expect(page.locator('#spinnerBalance')).toBeVisible();
  const balance = await page.locator('#spinnerBalance').textContent();
  expect(Number(balance)).toBeGreaterThanOrEqual(0);
  await page.getByRole('button', { name: 'Close Spinner' }).click();

  await page.getByRole('button', { name: 'Open Plink Plonk' }).click();
  await page.getByRole('button', { name: '20', exact: true }).click();
  await page.getByRole('button', { name: 'DROP', exact: true }).click();
  await page.waitForTimeout(3500);
  await expect(page.locator('#plinkBalls')).toBeVisible();
  await page.getByRole('button', { name: 'Close Plink Plonk' }).click();

  await page.getByRole('button', { name: 'Open Drawsound' }).click();
  const canvas = page.locator('.stage-canvas');
  const box = await canvas.boundingBox();
  await page.mouse.move(box.x + 100, box.y + 100);
  await page.mouse.down();
  await page.mouse.move(box.x + 300, box.y + 180, { steps: 12 });
  await page.mouse.up();
  await page.getByRole('button', { name: 'Clear' }).click();
  await page.getByRole('button', { name: 'Close Drawsound' }).click();

  await page.getByRole('button', { name: 'Open settings' }).click();
  await expect(page.locator('#settingsDialog')).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();

  expect(errors).toEqual([]);
});
