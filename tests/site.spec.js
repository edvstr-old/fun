const { test, expect } = require('@playwright/test');

test('all game cards open and return without runtime errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.goto('/');
  await expect(page.locator('.game-card')).toHaveCount(8);

  for (const name of ['Spinner', 'Plink Plonk', 'Blobby', 'Bubbly', 'Rippledrop', 'Drawsound', 'Mirror Drawing', 'Scratchy']) {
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

  await page.getByRole('button', { name: 'Open Scratchy' }).click();
  await expect(page.locator('.scratch-message')).toHaveCount(0);
  const scratchCanvas = page.locator('.scratch-foil');
  const scratchBox = await scratchCanvas.boundingBox();
  await page.mouse.move(scratchBox.x + 80, scratchBox.y + 80);
  await page.mouse.down();
  await page.mouse.move(scratchBox.x + 180, scratchBox.y + 130, { steps: 8 });
  await page.mouse.up();
  const scratchedAlpha = await scratchCanvas.evaluate(canvas => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return canvas.getContext('2d').getImageData(Math.round(130 * scaleX), Math.round(105 * scaleY), 1, 1).data[3];
  });
  expect(scratchedAlpha).toBeLessThan(32);
  await expect(page.locator('#scratchStatus')).toContainText('revealed');
  await page.getByRole('button', { name: 'Reveal all' }).click();
  await expect(page.locator('#scratchStatus')).toHaveText('Rainbow revealed!');
  await page.getByRole('button', { name: 'New card' }).click();
  await expect(page.locator('#scratchStatus')).toHaveText('Scratch to reveal the rainbow.');
  await page.getByRole('button', { name: 'Close Scratchy' }).click();

  await page.getByRole('button', { name: 'Open settings' }).click();
  await expect(page.locator('#settingsDialog')).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();

  expect(errors).toEqual([]);
});
