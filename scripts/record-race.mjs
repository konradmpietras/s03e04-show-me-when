import { mkdir, writeFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const [url, output] = process.argv.slice(2);
const panelMode = process.argv.includes('--panel');
if (!url?.startsWith('https://') || !output) throw new Error('Usage: record-race.mjs <https board> <private output folder>');
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ locale: 'en-GB', timezoneId: 'Europe/Berlin',
  viewport: { width: 1280, height: 900 }, recordVideo: { dir: output, size: { width: 1280, height: 900 } } });
// A visible pointer for the recording only; it never receives pointer events.
await context.addInitScript(() => {
  addEventListener('DOMContentLoaded', () => {
    const pointer = document.createElement('div');
    pointer.style.cssText = 'position:fixed;width:18px;height:18px;border:3px solid #d22;border-radius:50%;pointer-events:none;z-index:9999;transform:translate(-50%,-50%)';
    document.body.append(pointer);
    addEventListener('mousemove', (event) => { pointer.style.left = `${event.clientX}px`; pointer.style.top = `${event.clientY}px`; });
  });
});
const page = await context.newPage();
const start = performance.now();
const events = [];
const pending = [];
const seconds = () => Math.round((performance.now() - start) / 100) / 10;
page.on('response', (response) => {
  if (!response.url().includes('/show-me-when/api/')) return;
  pending.push((async () => {
    const address = new URL(response.url());
    address.searchParams.set('t', '[MASKED]');
    events.push({ at: seconds(), method: response.request().method(), url: address.href,
      status: response.status(), body: await response.text() });
  })());
});
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('incident-row').first().waitFor();
  const sha = await page.getByTestId('build-sha').innerText();
  const count = await page.getByTestId('incident-row').count();
  const intendedRow = page.getByTestId('incident-row').first();
  const intendedId = await intendedRow.getAttribute('data-id');
  const aim = panelMode ? intendedRow : intendedRow.getByTestId('ack');
  const box = await aim.boundingBox();
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.waitForTimeout(6000);
  await page.mouse.move(point.x, point.y, { steps: 30 });
  const aimedAt = seconds();
  await page.screenshot({ path: `${output}/intended.png`, fullPage: true });
  // Keep the same physical target while the live board changes; do not re-locate Ack.
  await page.waitForFunction((oldCount) => document.querySelectorAll('[data-testid="incident-row"]').length > oldCount, count);
  await page.waitForTimeout(120);
  const atSeconds = seconds();
  await page.mouse.click(point.x, point.y);
  let initiallyOpenedId = null;
  let panelAckAt = null;
  if (panelMode) {
    await page.getByTestId('incident-panel').waitFor();
    initiallyOpenedId = await page.getByTestId('incident-panel').getAttribute('data-id');
    if (await page.getByTestId('acked').count()) throw new Error('Opening a panel must not acknowledge anything');
    await page.waitForTimeout(2500); // Read the named incident before committing an Ack.
    if (initiallyOpenedId !== intendedId) {
      await page.locator(`[data-testid="incident-row"][data-id="${intendedId}"]`).click();
      await page.waitForTimeout(2500);
    }
    const selected = await page.getByTestId('incident-panel').getAttribute('data-id');
    if (selected !== intendedId) throw new Error('Selected panel does not name the intended incident');
    panelAckAt = seconds();
    await page.getByTestId('panel-ack').click();
  }
  await page.getByTestId('acked').waitFor();
  const actualId = await page.getByTestId('acked').locator('..').getAttribute('data-id');
  await page.screenshot({ path: `${output}/actual.png`, fullPage: true });
  await page.waitForTimeout(panelMode ? 11000 : 5000);
  const finalPanelId = panelMode ? await page.getByTestId('incident-panel').getAttribute('data-id') : null;
  const at = `${String(Math.floor(atSeconds / 60)).padStart(2, '0')}:${String(Math.floor(atSeconds % 60)).padStart(2, '0')}`;
  const observation = { url, sha, intendedId, actualId, point, aimedAt, at, atSeconds,
    panelMode, initiallyOpenedId, panelAckAt, finalPanelId,
    mismatch: intendedId !== actualId, note: 'Pointer ring is a recording-only visual aid with pointer-events:none. API and application code are unmodified.' };
  await writeFile(`${output}/observation.json`, JSON.stringify(observation, null, 2));
  console.log(JSON.stringify(observation));
} finally {
  await context.close();
  await Promise.allSettled(pending);
  await writeFile(`${output}/http.json`, JSON.stringify(events, null, 2));
  await browser.close();
}
