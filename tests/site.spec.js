const { test, expect } = require('@playwright/test');

test('master volume supports amplification and remembers the selected level', async ({ page }) => {
  await page.addInitScript(() => {
    const AudioContextClass = window.AudioContext;
    if (!AudioContextClass) return;
    window.__audioGainValues = [];
    const createGain = AudioContextClass.prototype.createGain;
    AudioContextClass.prototype.createGain = function (...args) {
      const gainNode = createGain.apply(this, args);
      const setValueAtTime = gainNode.gain.setValueAtTime.bind(gainNode.gain);
      gainNode.gain.setValueAtTime = (value, ...targetArgs) => {
        window.__audioGainValues.push(value);
        return setValueAtTime(value, ...targetArgs);
      };
      return gainNode;
    };
  });

  await page.goto('/');
  const volumeControl = page.getByRole('slider', { name: 'Master volume' });
  await expect(volumeControl).toHaveAttribute('max', '1000');
  await volumeControl.evaluate(input => {
    input.value = '1000';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(page.locator('#volumeValue')).toHaveText('1000%');
  await page.getByRole('button', { name: 'Toggle sound' }).click();
  await page.getByRole('button', { name: 'Toggle sound' }).click();
  await expect.poll(() => page.evaluate(() => window.__audioGainValues)).toContain(1.2);
  expect(await page.evaluate(() => localStorage.getItem('dopamine-volume'))).toBe('1000');
  await page.reload();
  await expect(volumeControl).toHaveValue('1000');
  await expect(page.locator('#volumeValue')).toHaveText('1000%');
});

test('front-page card titles fit at desktop and mobile widths', async ({ page }) => {
  await page.goto('/');

  for (const width of [1280, 901, 375, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const clippedTitles = await page.locator('.game-card').evaluateAll(cards =>
      cards.flatMap(card => {
        const title = card.querySelector('.card-title');
        const range = document.createRange();
        range.selectNodeContents(title);
        return range.getBoundingClientRect().right > card.getBoundingClientRect().right - 8
          ? [title.textContent]
          : [];
      })
    );
    expect(clippedTitles, `card title clipped at ${width}px`).toEqual([]);
  }
});

test('all game cards open and return without runtime errors', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.addInitScript(() => {
    const AudioContextClass = window.AudioContext;
    if (!AudioContextClass) return;
    window.__bufferSourceStarts = 0;
    window.__oscillatorStarts = 0;
    window.__scratchGainTargets = [];
    const createBufferSource = AudioContextClass.prototype.createBufferSource;
    const createOscillator = AudioContextClass.prototype.createOscillator;
    const createGain = AudioContextClass.prototype.createGain;
    AudioContextClass.prototype.createOscillator = function (...args) {
      const oscillator = createOscillator.apply(this, args);
      const start = oscillator.start.bind(oscillator);
      oscillator.start = (...startArgs) => {
        window.__oscillatorStarts++;
        return start(...startArgs);
      };
      return oscillator;
    };
    AudioContextClass.prototype.createGain = function (...args) {
      const gainNode = createGain.apply(this, args);
      const setTargetAtTime = gainNode.gain.setTargetAtTime.bind(gainNode.gain);
      gainNode.gain.setTargetAtTime = (value, ...targetArgs) => {
        window.__scratchGainTargets.push(value);
        return setTargetAtTime(value, ...targetArgs);
      };
      return gainNode;
    };
    AudioContextClass.prototype.createBufferSource = function (...args) {
      const source = createBufferSource.apply(this, args);
      const start = source.start.bind(source);
      source.start = (...startArgs) => {
        window.__bufferSourceStarts++;
        return start(...startArgs);
      };
      return source;
    };
  });

  await page.goto('/');
  await expect(page.locator('.game-card')).toHaveCount(9);
  const firstCardWidth = await page.locator('.game-card').nth(0).evaluate(card => card.getBoundingClientRect().width);
  const secondCardWidth = await page.locator('.game-card').nth(1).evaluate(card => card.getBoundingClientRect().width);
  expect(firstCardWidth).toBeCloseTo(secondCardWidth, 0);
  await page.setViewportSize({ width: 390, height: 844 });
  const mobileCardWidths = await page.locator('.game-card').evaluateAll(cards => cards.slice(0, 2).map(card => card.getBoundingClientRect().width));
  expect(mobileCardWidths[0]).toBeCloseTo(mobileCardWidths[1], 0);
  await page.setViewportSize({ width: 1280, height: 720 });

  for (const name of ['Spinner', 'Plink Plonk', 'Blobby', 'Bubbly', 'Rippledrop', 'Drawsound', 'Mirror Drawing', 'Mirrorsound', 'Scratchy']) {
    await page.getByRole('button', { name: `Open ${name}` }).click();
    await expect(page.locator('.stage-header h2')).toHaveText(name);
    await expect(page.locator('#stageContent canvas').first()).toBeVisible();
    await page.getByRole('button', { name: `Close ${name}` }).click();
  }

  await page.getByRole('button', { name: 'Open Rippledrop' }).click();
  await page.waitForTimeout(600);
  const rippleCanvas = page.locator('.stage-canvas');
  const rippleBox = await rippleCanvas.boundingBox();
  await page.mouse.click(rippleBox.x + rippleBox.width / 2, rippleBox.y + rippleBox.height * .48);
  await page.waitForTimeout(80);
  const ripplePixels = await rippleCanvas.evaluate(canvas => {
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let visible = 0;
    for (let alpha = 3; alpha < data.length; alpha += 4) {
      if (data[alpha]) visible++;
    }
    return visible;
  });
  expect(ripplePixels).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Close Rippledrop' }).click();

  await page.getByRole('button', { name: 'Open Spinner' }).click();
  await page.getByRole('button', { name: 'SPIN', exact: true }).click();
  await page.waitForTimeout(2800);
  await expect(page.locator('#spinnerBalance')).toBeVisible();
  const balance = await page.locator('#spinnerBalance').textContent();
  expect(Number(balance)).toBeGreaterThanOrEqual(0);
  await page.getByRole('button', { name: 'Close Spinner' }).click();

  await page.getByRole('button', { name: 'Open Plink Plonk' }).click();
  await page.waitForTimeout(600);
  const plinkCanvas = page.locator('.stage-canvas');
  const pegSpan = await plinkCanvas.evaluate(canvas => {
    const { width, height } = canvas;
    const pixels = canvas.getContext('2d').getImageData(0, 0, width, height).data;
    let minX = width, maxX = 0;
    for (let y = 0; y < height - 100; y++) {
      for (let x = 0; x < width; x++) {
        if (pixels[(y * width + x) * 4 + 3] > 0) {
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
        }
      }
    }
    return (maxX - minX) / width;
  });
  expect(pegSpan).toBeGreaterThan(.7);
  await page.getByRole('button', { name: '1', exact: true }).click();
  await page.getByRole('button', { name: 'DROP', exact: true }).click();
  const horizontalTravel = [];
  for (let sample = 0; sample < 12; sample++) {
    await page.waitForTimeout(75);
    const centroid = await plinkCanvas.evaluate(canvas => {
      const { width, height } = canvas;
      const pixels = canvas.getContext('2d').getImageData(0, 0, width, height).data;
      let totalX = 0, count = 0;
      for (let y = Math.floor(height * .05); y < height * .8; y++) {
        for (let x = 0; x < width; x++) {
          const pixel = (y * width + x) * 4;
          if (pixels[pixel] > 240 && pixels[pixel + 1] > 240 && pixels[pixel + 2] > 245) {
            totalX += x;
            count++;
          }
        }
      }
      return count ? totalX / count : null;
    });
    if (centroid !== null) horizontalTravel.push(centroid);
  }
  expect(horizontalTravel.length).toBeGreaterThan(2);
  const plinkWidth = await plinkCanvas.evaluate(canvas => canvas.width);
  expect(Math.max(...horizontalTravel) - Math.min(...horizontalTravel)).toBeGreaterThan(plinkWidth * .005);
  await expect(page.locator('#plinkBalls')).toBeVisible();
  await page.getByRole('button', { name: 'Close Plink Plonk' }).click();

  await page.getByRole('button', { name: 'Open Drawsound' }).click();
  await page.waitForTimeout(600);
  const canvas = page.locator('.stage-canvas');
  const box = await canvas.boundingBox();
  const directions = [[100, 120, 300, 120], [300, 160, 100, 160], [340, 100, 340, 270], [380, 270, 380, 100]];
  for (const [startX, startY, endX, endY] of directions) {
    await page.mouse.move(box.x + startX, box.y + startY);
    await page.mouse.down();
    await page.mouse.move(box.x + endX, box.y + endY, { steps: 12 });
    await page.mouse.up();
  }
  const drawnDirections = await canvas.evaluate((element, paths) => {
    const rect = element.getBoundingClientRect();
    const ctx = element.getContext('2d');
    return paths.map(([x1, y1, x2, y2]) => {
      for (let step = 2; step < 20; step++) {
        const progress = step / 20;
        const x = Math.round((x1 + (x2 - x1) * progress) * element.width / rect.width);
        const y = Math.round((y1 + (y2 - y1) * progress) * element.height / rect.height);
        for (let offset = -5; offset <= 5; offset++) {
          if (ctx.getImageData(x + offset, y + offset, 1, 1).data[3] > 0) return true;
        }
      }
      return false;
    });
  }, directions);
  expect(drawnDirections).toEqual([true, true, true, true]);
  await page.getByRole('button', { name: 'Clear' }).click();
  await page.getByRole('button', { name: 'Close Drawsound' }).click();

  await page.getByRole('button', { name: 'Open Mirror Drawing' }).click();
  await page.waitForTimeout(600);
  const mirrorCanvas = page.locator('.stage-canvas');
  const mirrorBox = await mirrorCanvas.boundingBox();
  const mirrorCenter = mirrorBox.x + mirrorBox.width / 2;
  await page.mouse.move(mirrorCenter - 80, mirrorBox.y + 100);
  await page.mouse.down();
  await page.mouse.move(mirrorCenter - 80, mirrorBox.y + 180, { steps: 8 });
  await page.mouse.up();
  const mirroredAlphas = await mirrorCanvas.evaluate(canvas => {
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext('2d');
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = Math.round((rect.width / 2 - 80) * scaleX);
    const mirroredX = Math.round((rect.width / 2 + 80) * scaleX);
    const y = Math.round(140 * canvas.height / rect.height);
    function alphaAround(sampleX) {
      let total = 0;
      for (let dy = -6; dy <= 6; dy++) {
        for (let dx = -6; dx <= 6; dx++) {
          total += ctx.getImageData(sampleX + dx, y + dy, 1, 1).data[3];
        }
      }
      return total;
    }
    return [alphaAround(x), alphaAround(mirroredX)];
  });
  expect(mirroredAlphas[0]).toBeGreaterThan(0);
  expect(mirroredAlphas[1]).toBeGreaterThan(0);
  expect(Math.abs(mirroredAlphas[1] - mirroredAlphas[0])).toBeLessThan(Math.max(...mirroredAlphas) * .05);
  await page.getByRole('button', { name: 'Close Mirror Drawing' }).click();

  await page.getByRole('button', { name: 'Open Mirrorsound' }).click();
  await page.waitForTimeout(600);
  const mirrorsoundCanvas = page.locator('.stage-canvas');
  const mirrorsoundBox = await mirrorsoundCanvas.boundingBox();
  const oscillatorStartsBeforeDrawing = await page.evaluate(() => window.__oscillatorStarts);
  await page.mouse.move(mirrorsoundBox.x + mirrorsoundBox.width / 2 - 80, mirrorsoundBox.y + 100);
  await page.mouse.down();
  await page.mouse.move(mirrorsoundBox.x + mirrorsoundBox.width / 2 - 80, mirrorsoundBox.y + 180, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => window.__oscillatorStarts)).toBeGreaterThan(oscillatorStartsBeforeDrawing);
  const mirrorsoundAlphas = await mirrorsoundCanvas.evaluate(canvas => {
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext('2d');
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = Math.round((rect.width / 2 - 80) * scaleX);
    const mirroredX = Math.round((rect.width / 2 + 80) * scaleX);
    const y = Math.round(140 * scaleY);
    return [x, mirroredX].map(sampleX => {
      let total = 0;
      for (let dy = -6; dy <= 6; dy++) {
        for (let dx = -6; dx <= 6; dx++) {
          total += ctx.getImageData(sampleX + dx, y + dy, 1, 1).data[3];
        }
      }
      return total;
    });
  });
  expect(mirrorsoundAlphas[0]).toBeGreaterThan(0);
  expect(mirrorsoundAlphas[1]).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Close Mirrorsound' }).click();

  await page.getByRole('button', { name: 'Open Scratchy' }).click();
  await page.waitForTimeout(600);
  const soundStartsBeforeScratching = await page.evaluate(() => window.__bufferSourceStarts);
  await expect(page.locator('.scratch-message')).toHaveCount(0);
  const scratchCanvas = page.locator('.scratch-foil');
  const scratchBox = await scratchCanvas.boundingBox();
  const scratchBoardCenter = await page.locator('.scratch-board').evaluate(board => {
    const boardRect = board.getBoundingClientRect();
    const contentRect = board.parentElement.getBoundingClientRect();
    return {
      x: boardRect.left + boardRect.width / 2 - (contentRect.left + contentRect.width / 2),
      y: boardRect.top + boardRect.height / 2 - (contentRect.top + contentRect.height / 2)
    };
  });
  expect(Math.abs(scratchBoardCenter.x)).toBeLessThan(1);
  expect(Math.abs(scratchBoardCenter.y)).toBeLessThan(1);
  await page.mouse.move(scratchBox.x + 18, scratchBox.y + 18);
  await page.mouse.down();
  for (let row = 0; row < 16; row++) {
    const x = scratchBox.x + (row % 2 === 0 ? scratchBox.width - 18 : 18);
    const y = scratchBox.y + 18 + row * (scratchBox.height - 36) / 15;
    await page.mouse.move(x, y, { steps: 10 });
  }
  await page.mouse.up();
  const soundStartsAfterScratching = await page.evaluate(() => window.__bufferSourceStarts);
  expect(soundStartsAfterScratching).toBeGreaterThan(soundStartsBeforeScratching);
  expect(await page.evaluate(() => window.__scratchGainTargets.some(value => value > .001))).toBe(true);
  const clearedTrackAlpha = await scratchCanvas.evaluate(canvas => {
    const rect = canvas.getBoundingClientRect();
    return canvas.getContext('2d').getImageData(
      Math.round(130 * canvas.width / rect.width),
      Math.round(105 * canvas.height / rect.height),
      1, 1
    ).data[3];
  });
  expect(clearedTrackAlpha).toBeLessThan(32);
  const gainTargetsBeforeRescratching = await page.evaluate(() => window.__scratchGainTargets.length);
  await page.mouse.move(scratchBox.x + 130, scratchBox.y + 105);
  await page.mouse.down();
  await page.mouse.move(scratchBox.x + 170, scratchBox.y + 105, { steps: 10 });
  await page.mouse.up();
  const soundStartsAfterRescratching = await page.evaluate(() => window.__bufferSourceStarts);
  expect(soundStartsAfterRescratching).toBe(soundStartsAfterScratching);
  const rescratchingGainTargets = await page.evaluate(start => window.__scratchGainTargets.slice(start), gainTargetsBeforeRescratching);
  expect(rescratchingGainTargets.every(value => value < .001)).toBe(true);
  const scratchedAlpha = await scratchCanvas.evaluate(canvas => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return canvas.getContext('2d').getImageData(Math.round(130 * scaleX), Math.round(105 * scaleY), 1, 1).data[3];
  });
  expect(scratchedAlpha).toBeLessThan(32);
  const scratchStatus = page.locator('#scratchStatus');
  await expect(scratchStatus).toContainText('scratched');
  const scratchedPercent = await scratchStatus.evaluate(status => Number.parseInt(status.textContent, 10));
  expect(scratchedPercent).toBeGreaterThan(58);
  await expect(scratchStatus).not.toHaveText('Rainbow revealed!');
  await page.getByRole('button', { name: 'Reveal all' }).click();
  await expect(page.locator('#scratchStatus')).toHaveText('Rainbow revealed!');
  await page.getByRole('button', { name: 'New card' }).click();
  await expect(page.locator('#scratchStatus')).toHaveText('Scratch to reveal the rainbow.');
  const slowScratchGainStart = await page.evaluate(() => window.__scratchGainTargets.length);
  await page.mouse.move(scratchBox.x + 100, scratchBox.y + 100);
  await page.mouse.down();
  for (let step = 1; step <= 3; step++) {
    await page.waitForTimeout(150);
    await page.mouse.move(scratchBox.x + 100 + step * 3, scratchBox.y + 100, { steps: 2 });
  }
  await page.mouse.up();
  const slowScratchGainTargets = await page.evaluate(start => window.__scratchGainTargets.slice(start), slowScratchGainStart);
  const audibleSlowScratchTargets = slowScratchGainTargets.filter(value => value > .001);
  expect(audibleSlowScratchTargets.length).toBeGreaterThan(0);
  expect(Math.max(...audibleSlowScratchTargets) - Math.min(...audibleSlowScratchTargets)).toBeLessThan(1e-8);
  expect(slowScratchGainTargets.slice(0, -1).every(value => value > .001)).toBe(true);
  await page.getByRole('button', { name: 'Close Scratchy' }).click();

  await page.getByRole('button', { name: 'Open settings' }).click();
  await expect(page.locator('#settingsDialog')).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();

  expect(errors).toEqual([]);
});
