import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');

const base = new URL('../app/', import.meta.url);
const server = createServer(async (req, res) => {
  try {
    const path = req.url === '/' ? 'index.html' : req.url.slice(1);
    const file = new URL(path, base);
    if (!file.href.startsWith(base.href)) { res.writeHead(403).end(); return; }
    res.setHeader('Content-Type', path.endsWith('.js') ? 'text/javascript' : path.endsWith('.css') ? 'text/css' : 'text/html');
    if (path === 'config.js') {
      res.end("export const API = 'https://incident.test/api'; export const SESSION = 'test-session';");
    } else res.end(await readFile(file));
  } catch { res.writeHead(404).end(); }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ headless: true });
const incident = (id, openedAt, summary = 'Test incident') => ({
  id, openedAt, summary, service: 'booking-api', region: 'eu-west', severity: 'sev2',
});
const first = incident('INC-1', '2026-12-01T23:30:00.000Z');
const newer = incident('INC-2', '2026-12-02T00:30:00.000Z');
try {
  for (const [locale, timezoneId] of [['de-DE', 'Europe/Berlin'], ['en-NZ', 'Pacific/Auckland']]) {
    const context = await browser.newContext({ locale, timezoneId });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    let calls = 0;
    let ackId;
    let firstRequest;
    const requested = new Promise((resolve) => { firstRequest = resolve; });
    let finishInitial;
    const initialWait = new Promise((resolve) => { finishInitial = resolve; });
    await page.route('https://incident.test/api/**', async (route) => {
      const request = new URL(route.request().url());
      if (request.pathname.endsWith('/ack')) {
        ackId = request.searchParams.get('id');
        assert.equal(request.searchParams.get('cursor'), `cursor-${calls}`);
        await route.fulfill({ json: { id: ackId, ackedAt: new Date().toISOString(), receipt: 'test-receipt' } });
      } else {
        calls++;
        if (calls === 1) { firstRequest(); await initialWait; }
        await route.fulfill({ json: { incidents: calls === 1 ? [first] : [first, newer], cursor: `cursor-${calls}` } });
      }
    });
    await page.goto(url);
    await requested;
    assert.equal(await page.getByTestId('loader').isVisible(), true);
    finishInitial();
    await page.getByTestId('incident-row').first().waitFor();
    assert.equal(await page.getByTestId('loader').count(), 0);
    assert.equal(await page.getByTestId('empty').isVisible(), false);
    const time = page.locator('time').first();
    assert.equal(await time.getAttribute('datetime'), first.openedAt);
    const expected = await page.evaluate((iso) => new Intl.DateTimeFormat(navigator.language, {
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).format(new Date(iso)), first.openedAt);
    assert.equal(await time.innerText(), expected);
    assert.match(expected, locale === 'de-DE' ? /02\.12\.2026.*00:30:00/ : /02\/12\/2026.*12:30:00/);
    await page.getByTestId('ack').click();
    await page.getByTestId('acked').waitFor();
    assert.equal(ackId, 'INC-1');
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="incident-row"]').length === 2);
    assert.equal(await page.getByTestId('incident-row').first().getAttribute('data-id'), 'INC-2');
    assert.equal(await page.locator('[data-id="INC-1"] [data-testid="acked"]').count(), 1);
    assert.deepEqual(errors, []);
    console.log(`PASS ${locale} / ${timezoneId}: loader, local date (${expected}), correct Ack id + cursor, polling, newest first, Ack survives refresh`);
    await context.close();
  }

  const page = await browser.newPage();
  let fail = true;
  await page.route('https://incident.test/api/**', (route) => fail
    ? route.fulfill({ status: 503, body: 'unavailable' })
    : route.fulfill({ json: { incidents: [], cursor: 'empty' } }));
  await page.goto(url);
  await page.getByRole('status').filter({ hasText: 'Could not update' }).waitFor();
  assert.equal(await page.getByTestId('loader').isVisible(), true);
  fail = false;
  await page.getByTestId('empty').waitFor();
  assert.equal(await page.getByTestId('loader').count(), 0);
  console.log('PASS failed initial load retries automatically and successful empty response shows empty state');
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
