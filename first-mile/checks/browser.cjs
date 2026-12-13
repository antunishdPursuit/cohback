// Optional offline browser checks. Run separately with Playwright and Chrome installed.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
let browser;
before(async () => {
  browser = await chromium.launch({
    executablePath: process.platform === 'darwin'
      ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined,
    args: ['--disable-background-networking', '--disable-sync'],
  });
});
after(async () => browser?.close());

async function openDemo(t, folder) {
  const page = await browser.newPage({ offline: true });
  page.setDefaultTimeout(3000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', r => { if (!r.url().startsWith('file:')) errors.push(r.url()); });
  t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
  await page.goto(pathToFileURL(path.resolve(__dirname, '..', folder, 'index.html')).href);
  return page;
}

test('show affordable alternative without silently changing the chosen band', async t => {
  const p = await openDemo(t, 'planner');
  await p.selectOption('#mode', 'local');
  await p.fill('#minimum', '0');
  await p.fill('#budget', '1580');
  assert.match(await p.textContent('#message'), /outer area.*affordable/i);
  assert.equal(await p.textContent('#count'), '0 students');
  assert.equal(await p.textContent('#left'), 'ARS 1,580.00');
  await p.selectOption('#city', 'lisbon');
  assert.equal(await p.inputValue('#budget'), '');
  await p.check('[value=outer]');
  await p.fill('#budget', '3.80');
  assert.match(await p.textContent('#message'), /city center.*affordable/i);
  assert.equal(await p.textContent('#left'), 'EUR 3.80');
});

test('editing a venue keeps fare links and the allocation live region stable', async t => {
  const p = await openDemo(t, 'planner');
  await p.selectOption('#mode', 'local');
  await p.fill('#budget', '10000');
  const changes = await p.evaluate(() => {
    const observer = new MutationObserver(() => {});
    for (const selector of ['#rates', '[role=status]'])
      observer.observe(document.querySelector(selector), { subtree: true, childList: true, characterData: true });
    const field = document.querySelector('#venue');
    for (const letter of 'Workshop hall') {
      field.value += letter;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    }
    return observer.takeRecords().length;
  });
  assert.equal(changes, 0);
  assert.match(await p.textContent('#workshop'), /Workshop hall/);
});
