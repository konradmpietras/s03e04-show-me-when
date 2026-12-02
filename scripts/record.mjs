import { mkdir, writeFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');

const url = process.argv[2];
const output = process.argv[3];
if (!url?.startsWith('https://') || !output) throw new Error('Usage: record.mjs <https board> <private output folder>');
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  locale: 'en-GB', timezoneId: 'Europe/Berlin',
  viewport: { width: 1280, height: 900 },
  recordVideo: { dir: output, size: { width: 1280, height: 900 } },
});
const page = await context.newPage();
const start = performance.now();
const events = [];
const pending = [];
const seconds = () => Math.round((performance.now() - start) / 100) / 10;
page.on('pageerror', (error) => events.push({ at: seconds(), error: error.message }));
page.on('response', (response) => {
  if (response.url().includes('/show-me-when/api/')) {
    pending.push((async () => {
      const requestUrl = new URL(response.url());
      requestUrl.searchParams.set('t', '[MASKED]');
      events.push({ at: seconds(), method: response.request().method(), url: requestUrl.href,
        status: response.status(), body: await response.text() });
    })());
  }
});
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('incident-row').first().waitFor();
  const sha = await page.getByTestId('build-sha').innerText();
  const initialRows = await page.getByTestId('incident-row').allTextContents();
  await page.screenshot({ path: `${output}/opened.png`, fullPage: true });
  await page.waitForTimeout(6500);
  const selected = page.locator('[data-testid="incident-row"]').filter({ hasText: 'ilse' });
  const row = await selected.count() ? selected.first() : page.getByTestId('incident-row').last();
  const target = await row.getAttribute('data-id');
  await row.scrollIntoViewIfNeeded();
  await page.mouse.move(920, 400, { steps: 12 });
  await page.waitForTimeout(2000);
  const atSeconds = seconds();
  await row.getByTestId('ack').click();
  await row.getByTestId('acked').waitFor();
  const targetText = await row.innerText();
  await page.screenshot({ path: `${output}/acked.png`, fullPage: true });
  await page.waitForTimeout(8000);
  await page.getByTestId('incident-row').first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(5000);
  const finalRows = await page.getByTestId('incident-row').allTextContents();
  const at = `${String(Math.floor(atSeconds / 60)).padStart(2, '0')}:${String(Math.floor(atSeconds % 60)).padStart(2, '0')}`;
  await writeFile(`${output}/observation.json`, JSON.stringify({ url, sha, locale: 'en-GB', timezone: 'Europe/Berlin', at, atSeconds, target, targetText, initialRows, finalRows }, null, 2));
  console.log(JSON.stringify({ sha, target, at, initialCount: initialRows.length, finalCount: finalRows.length }));
} finally {
  await context.close();
  await Promise.allSettled(pending);
  await writeFile(`${output}/http.json`, JSON.stringify(events, null, 2));
  await browser.close();
}
