import { test, expect } from '@playwright/test';

test('desktop dashboard keeps its full size and halftone reacts to the pointer', async ({ page }) => {
  await page.goto('/');
  for (const [width, height] of [[1840, 967], [1440, 900], [1366, 768], [1024, 768], [1440, 650]]) {
    await page.setViewportSize({ width, height });
    const dashboard = page.locator('.hero .product-window').first();
    await expect.poll(() => dashboard.evaluate(el => el.getBoundingClientRect().height)).toBeGreaterThan(615);
    await expect(dashboard.locator('.app-sidebar > .brand')).toBeVisible();
    await expect(dashboard.locator('tbody tr:visible')).toHaveCount(12);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  const canvas = page.locator('.terrain-canvas');
  await expect(canvas).toHaveAttribute('data-pattern', 'horizontal-halftone');
  const baseline = await canvas.evaluate(el => (el as HTMLCanvasElement).toDataURL());
  await page.mouse.move(100, 500);
  await expect.poll(() => canvas.evaluate(el => (el as HTMLCanvasElement).toDataURL())).not.toBe(baseline);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.workflow')).not.toHaveClass(/workflow-enhanced/);
  const still = await canvas.evaluate(el => (el as HTMLCanvasElement).toDataURL());
  await page.mouse.move(300, 650);
  await page.waitForTimeout(200);
  expect(await canvas.evaluate(el => (el as HTMLCanvasElement).toDataURL())).toBe(still);
});

test('responsive page has no horizontal overflow and all sections remain readable', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('for travel companies.');
  for (const width of [360, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
  await expect(page.locator('.hero').getByRole('link', { name: 'Talk to sales', exact: true })).toBeVisible();
  await expect(page.locator('a[href="mailto:contact@travcrm.com"]').first()).toHaveAttribute('href', 'mailto:contact@travcrm.com');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
});

test('solution illustrations animate, respond to input, and pause accessibly', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await expect(page.locator('.workflow')).toHaveClass(/workflow-enhanced/);
  await page.evaluate(() => document.fonts.ready);
  await page.locator('.solution-grid').scrollIntoViewIfNeeded();
  const artwork = page.getByRole('button', { name: 'Rotate diamond illustration' });
  const canvas = artwork.locator('canvas');
  const snapshot = () => canvas.evaluate(el => (el as HTMLCanvasElement).toDataURL());
  await expect(canvas).toHaveAttribute('data-animating', 'true');
  const initial = await snapshot();
  await expect.poll(snapshot).not.toBe(initial);
  await artwork.hover({ position: { x: 30, y: 100 } });
  await expect(artwork).toHaveAttribute('data-interacting', 'true');
  await page.getByRole('button', { name: 'Pause illustrations', exact: true }).click();
  await expect(canvas).toHaveAttribute('data-animating', 'false');
  const still = await snapshot();
  await page.waitForTimeout(180);
  expect(await snapshot()).toBe(still);
  await artwork.focus(); await page.keyboard.press('Enter');
  await expect.poll(snapshot).not.toBe(still);
  await page.getByRole('button', { name: 'Play illustrations', exact: true }).click();
  await expect(canvas).toHaveAttribute('data-animating', 'true');
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await expect(canvas).toHaveAttribute('data-animating', 'false');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('.solution-grid').scrollIntoViewIfNeeded();
  await expect(canvas).toHaveAttribute('data-animating', 'false');
  await expect(page.getByRole('button', { name: 'Pause illustrations', exact: true })).toBeHidden();
  await page.getByRole('link', { name: 'Explore bookings & operations' }).click();
  await expect(page).toHaveURL(/#operations$/);
  await expect(page.locator('#operations')).toBeInViewport();
});

test('halftone objects have solid sides at both edge-on viewing angles', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#solutions');
  const objects = page.locator('.solution-art');
  for (let turn = 1; turn <= 4; turn++) {
    for (let index = 0; index < 3; index++) {
      const object = objects.nth(index), canvas = object.locator('canvas');
      await expect(canvas).toHaveAttribute('data-ready', 'true');
      await object.click();
      if (turn !== 1 && turn !== 4) continue;
      // Inspect a solid cross-section below the lock's intentional keyhole.
      // Union adjacent scanlines so the halftone spacing isn't counted as a gap.
      const gap = await canvas.evaluate((el, logicalY) => {
        const c = el as HTMLCanvasElement;
        const ctx = c.getContext('2d')!;
        const top = Math.floor((logicalY - 3) * c.height / 270);
        const height = Math.ceil(6 * c.height / 270);
        const data = ctx.getImageData(0, top, c.width, height).data;
        const columns = Array.from({ length: c.width }, (_, x) => {
          for (let y = 0; y < height; y++) if (data[(y * c.width + x) * 4 + 3] > 30) return true;
          return false;
        });
        const first = columns.indexOf(true), last = columns.lastIndexOf(true);
        if (first < 0 || last - first < 10) return Infinity;
        let longest = 0, run = 0;
        for (let x = first; x <= last; x++) { run = columns[x] ? 0 : run + 1; longest = Math.max(longest, run); }
        return longest;
      }, index === 2 ? 205 : 160);
      expect(gap).toBeLessThanOrEqual(3);
    }
  }
});

test('mobile navigation traps focus, closes on Escape, and follows anchors', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const toggle = page.getByRole('button', { name: 'Open navigation' });
  await toggle.click();
  await expect(page.getByRole('navigation', { name: 'Mobile navigation' })).toBeVisible();
  const last = page.locator('.mobile-contact'); await last.focus(); await page.keyboard.press('Tab');
  await expect(page.locator('.brand-link')).toBeFocused();
  await page.keyboard.press('Escape'); await expect(toggle).toBeFocused();
  await toggle.click();
  await page.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('link', { name: 'Team', exact: true }).click();
  await expect(page).toHaveURL(/#team$/);
  await expect(page.getByRole('navigation', { name: 'Mobile navigation' })).toBeHidden();
});

test('product tabs, example stories and FAQ work with keyboard', async ({ page }) => {
  await page.goto('/');
  const first = page.getByRole('tab', { name: 'Enquiries', exact: true });
  await first.focus(); await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Booking operations' })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#preview-panel-2')).toBeVisible();
  const next = page.getByRole('button', { name: 'Next story', exact: true });
  const previous = page.getByRole('button', { name: 'Previous story', exact: true });
  await expect(previous).toBeDisabled();
  await next.focus(); await page.keyboard.press('Enter');
  await expect(page.locator('.review-count')).toHaveText('2/3');
  await expect(page.locator('.review-slide[aria-hidden=false]')).toHaveCount(1);
  await page.keyboard.press('End');
  await expect(page.locator('.review-count')).toHaveText('3/3');
  await expect(next).toBeDisabled();
  await previous.focus(); await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.review-count')).toHaveText('2/3');
  await page.keyboard.press('Home');
  await expect(page.locator('.review-count')).toHaveText('1/3');
  const faq = page.locator('.faq-item').first(); await faq.locator('summary').click();
  await expect(faq.locator('p')).toBeVisible();
});

test('story artwork morphs, pauses, and respects visibility and reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await expect(page.locator('.workflow')).toHaveClass(/workflow-enhanced/);
  await page.evaluate(() => document.fonts.ready);
  await page.locator('#stories').scrollIntoViewIfNeeded();
  const canvas = page.locator('.review-sculpture canvas');
  const snapshot = () => canvas.evaluate(el => (el as HTMLCanvasElement).toDataURL());
  await expect(canvas).toHaveAttribute('data-ready', 'true');
  await expect(canvas).toHaveAttribute('data-animating', 'true');
  const initial = await snapshot();
  await expect.poll(snapshot).not.toBe(initial);
  await page.getByRole('button', { name: 'Pause artwork animation' }).click();
  await expect(canvas).toHaveAttribute('data-animating', 'false');
  const still = await snapshot();
  await page.waitForTimeout(200);
  expect(await snapshot()).toBe(still);
  await page.getByRole('button', { name: 'Play artwork animation' }).click();
  await expect(canvas).toHaveAttribute('data-animating', 'true');
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect(canvas).toHaveAttribute('data-animating', 'false');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('#stories').scrollIntoViewIfNeeded();
  await expect(canvas).toHaveAttribute('data-animating', 'false');
  await expect(page.getByRole('button', { name: 'Pause artwork animation' })).toBeHidden();
});

test('contact and footer share the dark theme, with accessible background controls', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await expect(page.locator('.workflow')).toHaveClass(/workflow-enhanced/);
  await page.evaluate(() => document.fonts.ready);
  const header = page.locator('.site-header');
  const background = page.locator('.contact-block .contact-backdrop');
  const graphic = background.locator('svg');
  await expect(header).toHaveAttribute('data-theme', 'light');
  await page.locator('#demo').evaluate(el => window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 72, behavior: 'instant' }));
  await expect(header).toHaveAttribute('data-theme', 'dark');
  await expect(background).toHaveAttribute('data-visible', 'true');
  await expect(graphic).toHaveCSS('animation-play-state', 'running');
  const initial = await graphic.evaluate(el => getComputedStyle(el).transform);
  await expect.poll(() => graphic.evaluate(el => getComputedStyle(el).transform)).not.toBe(initial);
  await page.getByRole('button', { name: 'Pause background animation' }).click();
  await expect(graphic).toHaveCSS('animation-play-state', 'paused');
  await page.getByRole('button', { name: 'Play background animation' }).click();
  await expect(graphic).toHaveCSS('animation-play-state', 'running');
  await page.locator('#faq summary').first().click();
  await expect(page.locator('#faq details').first().locator('p')).toBeVisible();
  await expect(page.locator('.contact-block')).toHaveCSS('background-color', 'rgb(34, 34, 34)');
  await page.locator('.footer-inner').scrollIntoViewIfNeeded();
  await expect(header).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('.footer-inner')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect(header).toHaveAttribute('data-theme', 'light');
  await expect(graphic).toHaveCSS('animation-play-state', 'paused');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(graphic).toHaveCSS('animation-name', 'none');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#demo');
  // Native anchor padding leaves a strip of the light section above the form.
  // Cross the actual navbar boundary to exercise the dark mobile menu.
  await page.locator('#demo').evaluate(el => window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 64, behavior: 'instant' }));
  await expect(header).toHaveAttribute('data-theme', 'dark');
  // Exercise the sticky toggle with keyboard input. WebKit's automated
  // scrollIntoView before click can move the page back across the boundary.
  await page.getByRole('button', { name: 'Open navigation' }).evaluate(el => (el as HTMLButtonElement).focus({ preventScroll: true }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('navigation', { name: 'Mobile navigation' })).toHaveCSS('background-color', 'rgb(34, 34, 34)');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Open navigation' })).toBeFocused();
});

test('desktop scroll updates stages; reduced motion and resizing remove pinning', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await expect(page.locator('.workflow')).toHaveClass(/workflow-enhanced/);
  await page.locator('#workflow').evaluate(el => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 72, behavior: 'instant' }));
  const visual = page.locator('#enquiries .workflow-visual');
  await visual.hover({ position: { x: 100, y: 100 } });
  await expect(visual).toHaveAttribute('data-hover', 'true');
  await expect(visual.locator('.workflow-spotlight')).toHaveCSS('opacity', '0.92');
  await expect(visual.locator('.workflow-art')).not.toHaveCSS('translate', '0px');
  await page.locator('#workflow').evaluate(element => window.scrollTo({ top: element.getBoundingClientRect().top + window.scrollY - 72 + (element.clientHeight - window.innerHeight + 72) * .5, behavior: 'instant' }));
  await expect(page.locator('.workflow-index [data-step="1"]')).toHaveAttribute('aria-current', 'step');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.workflow')).not.toHaveClass(/workflow-enhanced/);
  await expect(page.locator('.workflow-panel[aria-hidden="true"]')).toHaveCount(0);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.workflow')).not.toHaveClass(/workflow-enhanced/);
  await expect(page.locator('.workflow-panel[aria-hidden="true"]')).toHaveCount(0);
  await expect(visual.locator('.workflow-spotlight')).toHaveCSS('display', 'none');
  await expect(visual.locator('.workflow-art')).toHaveCSS('translate', 'none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/#portal');
  await expect(page.locator('.workflow-index [data-step="2"]')).toHaveAttribute('aria-current', 'step');
  await page.setViewportSize({ width: 1440, height: 600 });
  await expect(page.locator('.workflow')).not.toHaveClass(/workflow-enhanced/);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#portal');
  // The URL already has #portal. Reload to exercise initial mobile deep-link
  // positioning, rather than the browser's same-document scroll restoration.
  await page.reload();
  await expect.poll(() => page.locator('#portal').evaluate(el => Math.abs(el.getBoundingClientRect().top - 84))).toBeLessThan(5);
});

test('booking chips descend, reveal rows in order, and reverse with scroll', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await expect(page.locator('.workflow')).toHaveClass(/workflow-enhanced/);
  const seek = async (progress: number) => {
    await page.locator('#workflow').evaluate((el, p) => window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 72 + (el.clientHeight - innerHeight + 72) * p, behavior: 'instant' }), progress);
  };
  const rows = page.locator('#operations .workflow-check-row');
  const visibleRows = () => rows.evaluateAll(els => els.filter(el => Number(getComputedStyle(el).opacity) > .99).length);
  const chip = page.locator('.workflow-delivery-chip').first();
  await seek(.38);
  await expect(chip).toHaveCSS('visibility', 'visible');
  await expect.poll(visibleRows).toBe(0);
  const startY = await chip.evaluate(el => new DOMMatrixReadOnly(getComputedStyle(el).transform).m42);
  await seek(.41);
  await expect.poll(() => chip.evaluate(el => new DOMMatrixReadOnly(getComputedStyle(el).transform).m42)).toBeGreaterThan(startY + 50);
  await seek(.49);
  await expect.poll(visibleRows).toBe(2);
  await seek(.63);
  await expect.poll(visibleRows).toBe(4);
  await seek(.38);
  await expect.poll(visibleRows).toBe(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(rows).toHaveCount(4);
  await expect.poll(visibleRows).toBe(4);
  await expect(chip).toHaveCSS('display', 'none');
});

test('feature previews animate in view, pause on request, and respect reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await expect(page.locator('.workflow')).toHaveClass(/workflow-enhanced/);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('.feature')).toHaveCount(3);
  await page.locator('.feature-grid').scrollIntoViewIfNeeded();
  const record = page.locator('.mini-moving-record');
  await expect(record).toHaveCSS('animation-play-state', 'running');
  const initial = await record.evaluate(el => getComputedStyle(el).transform);
  await expect.poll(() => record.evaluate(el => getComputedStyle(el).transform)).not.toBe(initial);
  await page.getByRole('button', { name: 'Pause previews' }).click();
  await expect(record).toHaveCSS('animation-play-state', 'paused');
  const stopped = await record.evaluate(el => getComputedStyle(el).transform);
  await page.waitForTimeout(200);
  expect(await record.evaluate(el => getComputedStyle(el).transform)).toBe(stopped);
  await page.getByRole('button', { name: 'Play previews' }).click();
  await expect(record).toHaveCSS('animation-play-state', 'running');
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect(record).toHaveCSS('animation-play-state', 'paused');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(record).toHaveCSS('animation-name', 'none');
  await expect(page.locator('.feature-preview-controls button')).toBeHidden();
});

test('demo failure preserves fields; retry keeps request ID and displays accepted success', async ({ page }) => {
  await page.route('https://challenges.cloudflare.com/**', route => route.fulfill({ contentType: 'application/javascript', body: `window.turnstile = { render(el, options) { window.testChallenge = options; setTimeout(() => options.callback('test-token'), 0); return 'test-widget'; }, reset() { setTimeout(() => window.testChallenge.callback('fresh-token'), 0); }, remove() {} };` }));
  const requests: Record<string, unknown>[] = [];
  await page.route('**/api/demo-requests', async route => {
    requests.push(route.request().postDataJSON());
    await route.fulfill({ status: requests.length === 1 ? 502 : 202, contentType: 'application/json', body: JSON.stringify({ message: requests.length === 1 ? 'Please retry or contact us directly.' : 'Demo request received. Our team will contact you to arrange a time.' }) });
  });
  await page.goto('/#demo');
  await page.getByLabel('Your name').fill('Alex Morgan');
  await page.getByLabel('Work email').fill('alex@example.com');
  await page.getByLabel('Agency / company').fill('Example Travel');
  await page.getByRole('checkbox').check();
  const submit = page.getByRole('button', { name: 'Request my demo' });
  await expect(submit).toBeEnabled(); await submit.click();
  await expect(page.locator('form').getByRole('alert')).toContainText('retry');
  await expect(page.getByLabel('Agency / company')).toHaveValue('Example Travel');
  await expect(submit).toBeEnabled(); await submit.click();
  await expect(page.getByRole('status')).toContainText('Demo request received');
  expect(requests).toHaveLength(2);
  expect(requests[0].requestId).toBe(requests[1].requestId);
  expect(requests[0].consent).toBe(true);
});

test('content remains available without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('.workflow-panel')).toHaveCount(3);
  await expect(page.locator('#operations')).toBeVisible();
  await expect(page.locator('.review-sculpture svg')).toBeVisible();
  await expect(page.locator('.solution-art svg')).toHaveCount(3);
  await expect(page.locator('.solution-art svg').first()).toBeVisible();
  await expect(page.locator('.review-slide[data-active=true]')).toContainText('confirmed plan');
  await expect(page.locator('noscript p')).toContainText('Enable JavaScript');
  await context.close();
});
