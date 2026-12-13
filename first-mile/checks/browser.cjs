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

async function openDemo(t, folder, hasTouch = false) {
  const page = await browser.newPage({ offline: true, hasTouch });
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

test('organizer mode is the keyboard default and cannot be changed after funding', async t => {
  const p = await openDemo(t, 'applications');
  assert.equal(await p.inputValue('#mode'), 'organizer');
  assert(!await p.isChecked('#prefer'));
  await p.focus('#fund');
  await p.keyboard.press('Enter');
  assert(await p.isDisabled('#mode'));
  await p.keyboard.press('Enter');
  assert(await p.isVisible('#apply'));
  await p.focus('#review');
  await p.keyboard.press('Enter');
  assert(await p.isHidden('#shared'));
  assert.match(await p.textContent('#waitlist'), /Student B/);
  await p.keyboard.press('Tab');
  await p.keyboard.press('Enter');
  assert.equal(await p.textContent('#outcome'), 'Selection confirmed');
});

test('shared mode pauses on dissent, clears votes on change and accepts both approval orders', async t => {
  const p = await openDemo(t, 'applications');
  await p.setViewportSize({ width: 375, height: 812 });
  for (const first of ['sponsor', 'organizer']) {
    const other = first === 'sponsor' ? 'organizer' : 'sponsor';
    await p.selectOption('#mode', 'shared');
    await p.check('#prefer');
    await p.click('#fund');
    await p.click('#publish');
    await p.check('[name=plan][value="1"]');
    await p.click('#review');
    assert(await p.isHidden('#confirm'));
    const click = name => p.getByRole('button', { name }).click();
    await p.selectOption('#actor', first);
    await click('Approve Student A');
    assert.equal(await p.getByRole('button', { name: 'Approve Student A' }).count(), 0);
    await p.selectOption('#actor', other);
    await click('Disagree');
    assert.equal(await p.textContent('#outcome'), 'Disagreement pending');
    await click('Revisit Student B');
    assert.match(await p.textContent('#ballots'), /organizer · pending .* sponsor · pending/);
    assert.match(await p.textContent('#waitlist'), /Student A/);
    await p.selectOption('#actor', first);
    await click('Approve Student B');
    assert.match(await p.textContent('#receipt'), new RegExp('Still needed · ' + other));
    await p.selectOption('#actor', other);
    await click('Approve Student B');
    assert.match(await p.textContent('#summary'), /Selected · Student B · 80/);
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await Promise.all([p.waitForEvent('load'), p.click('#reset')]);
  }
});

test('direct bands require known service and currency, never reuse unsupported estimates', async t => {
  const p = await openDemo(t, 'planner');
  for (const width of [375, 1200]) {
    await p.setViewportSize({ width, height: 840 });
    await p.selectOption('#city', 'lisbon');
    await p.selectOption('#mode', 'pilot');
    await p.check('[value=outer]');
    assert(await p.isHidden('#details'));
    await p.selectOption('#band', '4');
    await p.fill('#budget', '5.09');
    assert.equal(await p.textContent('#count'), '0 students');
    await p.fill('#budget', '5.10');
    assert.equal(await p.textContent('#cost'), 'EUR 5.10');
    await p.selectOption('#band', 'transfer');
    assert(await p.isHidden('#details'));
    assert.equal(await p.textContent('#rates'), '');
    assert.match(await p.textContent('#message'), /manual/i);
    await p.selectOption('#city', 'buenosAires');
    assert.equal(await p.inputValue('#budget'), '');
    await p.selectOption('#band', '3');
    assert(await p.isHidden('#details'));
    await p.selectOption('#card', 'registered');
    await p.fill('#budget', '3160');
    assert.equal(await p.textContent('#count'), '2 students');
    await p.selectOption('#card', 'unregistered');
    assert.equal(await p.textContent('#count'), '1 student');
    await p.check('[value=center]');
    await p.fill('#budget', '5072.28');
    assert.equal(await p.textContent('#cost'), 'ARS 5,072.28');
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await p.selectOption('#city', 'madrid');
    assert(await p.isHidden('#details'));
    assert.match(await p.textContent('#message'), /manual/i);
    await p.selectOption('#mode', 'local');
    await p.fill('#budget', '4');
    assert.equal(await p.textContent('#cost'), 'EUR 4.00');
  }
});

test('results retain their accessible name when source links change', async t => {
  const p = await openDemo(t, 'planner');
  const results = p.getByRole('region', { name: 'Round trips covered', exact: true });
  for (const mode of ['test', 'local', 'pilot']) {
    await p.selectOption('#mode', mode);
    for (const city of ['lisbon', 'buenosAires', 'madrid']) {
      await p.selectOption('#city', city);
      assert.equal(await results.count(), 1, mode + ' ' + city);
      const ids = await p.locator('[id]').evaluateAll(nodes => nodes.map(n => n.id));
      assert.equal(new Set(ids).size, ids.length);
    }
  }
});

for (const width of [320, 375, 400, 768, 769, 1280]) {
  test('application panel contrast at ' + width, async t => {
    const p = await openDemo(t, 'applications');
    await p.setViewportSize({ width, height: 880 });
    const ratios = await p.locator('#preferences, #rules, .toggle:visible').evaluateAll(nodes => {
      function luminance(css) {
        const [r, g, b] = css.match(/[0-9]+/g).map(n => n / 255)
          .map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
        return .2126 * r + .7152 * g + .0722 * b;
      }
      return nodes.map(el => {
        const fg = luminance(getComputedStyle(el).color);
        for (let node = el; node; node = node.parentElement) {
          const style = getComputedStyle(node);
          if (style.display === 'contents' || style.backgroundColor === 'rgba(0, 0, 0, 0)') continue;
          const bg = luminance(style.backgroundColor);
          return (Math.max(bg, fg) + .05) / (Math.min(bg, fg) + .05);
        }
      });
    });
    t.diagnostic('Heading, rules, checkbox label ' + ratios.map(r => r.toFixed(2)).join(', '));
    assert.equal(ratios.length, 3);
    assert(ratios.every(r => r >= 4.5));
  });
}

for (const method of ['mouse', 'touch', 'keyboard']) {
  test(method + ' approval requires a separate payment confirmation', async t => {
    const p = await openDemo(t, '', method === 'touch');
    if (method === 'touch') await p.setViewportSize({ width: 375, height: 812 });
    const button = name => p.getByRole('button', { name });
    for (const label of [/Commit 100/, /Verify enrollment/, /Deliver form/]) await button(label).click();
    const approve = button(/Approve work/);
    if (method === 'touch') {
      await approve.tap({ trial: true });
      const { x, y, width, height } = await approve.boundingBox();
      for (let i = 0; i < 2; i++) await p.touchscreen.tap(x + width / 2, y + height / 2);
    } else if (method === 'keyboard') {
      await approve.press('Enter');
      await p.keyboard.press('Enter');
    } else await approve.dblclick();
    assert.equal(await p.textContent('#reserved'), '80');
    assert.equal(await p.textContent('#paid'), '5');
    const check = p.getByRole('checkbox', { name: /80 to Learner A/ });
    const confirm = button(/Confirm payment/);
    assert(!await check.isChecked());
    assert(await confirm.isDisabled());
    if (method === 'keyboard') {
      await p.keyboard.press('Tab');
      assert(await check.evaluate(c => document.activeElement === c));
      for (const key of ['Space', 'Tab', 'Enter']) await p.keyboard.press(key);
    } else if (method === 'touch') {
      await check.tap();
      await confirm.tap();
    } else {
      await check.check();
      await confirm.click();
    }
    assert.equal(await p.textContent('#paid'), '85');
    assert.equal(await p.textContent('#reserved'), '0');
    assert.equal(await confirm.count(), 0);
  });
}

for (const shared of [true, false]) {
  test('connected workshop · ' + (shared ? 'shared mobile handoff' : 'organizer on time'), async t => {
    const p = await openDemo(t, 'applications', shared);
    await p.setViewportSize({ width: shared ? 375 : 1200, height: 844 });
    await p.goto(p.url() + '?recipient=Other&amount=900&currency=UYU#selected=G');
    const text = id => p.innerText('#' + id);
    const button = name => p.getByRole('button', { name });
    const click = name => button(name).click();
    const who = shared ? 'Student B' : 'Student A';
    const fare = shared ? 6 : 5;
    const remainder = 20 - fare;
    const workshop = await text('workshop');
    assert.match(workshop, /Montevideo.*16 December 2026/);
    const ledger = async (...parts) => {
      assert.equal(await text('workshop'), workshop);
      assert.equal(await text('total'), '100');
      const values = await p.locator('#ledger dd').allTextContents();
      assert.deepEqual(values.slice(1).map(Number), parts);
      assert.equal(parts.reduce((a, b) => a + b), 100);
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    };
    if (shared) {
      await p.selectOption('#mode', 'shared');
      await p.check('#prefer');
      await p.selectOption('#event', 'testing');
    } else await p.selectOption('#band', 'center');
    await click(/Commit 100/);
    await ledger(80 + fare, 0, 0, remainder, 0, 0);
    for (const id of ['band', 'mode', 'event', 'prefer']) assert(await p.isDisabled('#' + id));
    await click(/Publish and lock/);
    await p.check('[name=plan][value="1"]');
    await click(/Verify and review/);
    if (shared) {
      assert.match(await text('policy'), /Shared decision.*Browser testing lab/);
      await click(/Revisit Student B/);
      await button(/Approve Student B/).dblclick();
      assert.match(await text('ballots'), /organizer · Student B/);
      assert(await p.isHidden('#payment'));
      await p.selectOption('#actor', 'sponsor');
      await click(/Approve Student B/);
    } else await click(/Organizer · Confirm Student A/);
    assert.match(await text('summary'), new RegExp(who));
    assert.match(await text('paymentStatus'), new RegExp('Verify enrollment to pay ' + fare));
    assert.equal(await button(/Confirm payment/).count(), 0);
    await click(/Program operator · Verify enrollment/);
    assert.equal(await text('clock'), 'Day 1, 09:00 · ' + who);
    assert((await text('history')).includes('paid ' + fare + ' to ' + who));
    await ledger(80, 0, fare, remainder, 0, 0);
    await click(new RegExp(who + ' · Deliver'));
    assert.equal(await button(/Mina.*Approve/).count(), 0);
    assert.match(await text('paymentStatus'), /Jo reviews/);
    if (shared) {
      await click(/missed deadline/);
      assert.equal(await text('clock'), 'Day 3, 17:00 · Student B');
      assert.equal(await button(/Jo.*Approve/).count(), 0);
      assert.match(await text('paymentStatus'), /Mina is now/);
      await click(/Withdraw/);
      assert.match(await text('paymentStatus'), /withdrawal/i);
    }
    await ledger(0, 80, fare, remainder, 0, 0);
    assert.equal(await button(/Refund/).count(), 0);
    await button(shared ? /Mina.*Approve/ : /Jo.*Approve/).dblclick();
    await ledger(0, 80, fare, remainder, 0, 0);
    const confirm = button(/Confirm payment/);
    assert.match(await text('paymentStatus'), /awaiting confirmation/);
    assert.equal((await text('paymentStatus')).includes('Withdrawal recorded'), shared);
    assert(await confirm.isDisabled());
    const fill = () => confirm.evaluate(b => getComputedStyle(b).backgroundColor);
    const disabledFill = await fill();
    await p.getByRole('checkbox', { name: new RegExp('80 to ' + who) }).check();
    assert.notEqual(await fill(), disabledFill);
    await confirm.click();
    await ledger(0, 0, 80 + fare, 0, remainder, 0);
    assert((await text('history')).includes('Confirmed 80 to ' + who));
    await click(/Sponsor · Refund/);
    await ledger(0, 0, 80 + fare, 0, 0, remainder);
    assert.equal(await p.locator('#choices button').count(), 0);
    assert.equal(await text('stage'), 'Workshop settled');
  });
}

test('a second touch on the same spot cannot act for the next role', async t => {
  const p = await openDemo(t, '', true);
  await p.setViewportSize({ width: 375, height: 812 });
  const doubleTap = async name => {
    const button = p.getByRole('button', { name });
    await button.tap({ trial: true });
    const { x, y, width, height } = await button.boundingBox();
    for (let i = 0; i < 2; i++) await p.touchscreen.tap(x + width / 2, y + height / 2);
  };
  await doubleTap(/Commit 100/);
  await doubleTap(/Verify enrollment/);
  assert.equal(await p.textContent('#step-title'), 'Access paid');
  await doubleTap(/Deliver form/);
  await doubleTap(/missed deadline/);
  assert.equal(await p.textContent('#role'), 'Mina · program reviewer');
  assert(!/Withdrawn/.test(await p.textContent('#person')));
  await doubleTap(/Approve work/);
  assert.equal(await p.textContent('#reserved'), '80');
  assert(!await p.getByRole('checkbox').isChecked());
});

test('a quick pointer action at a different location still works', async t => {
  const p = await openDemo(t, 'applications');
  const result = await p.evaluate(() => {
    const mode = document.querySelector('#mode');
    mode.value = 'shared';
    mode.dispatchEvent(new Event('change'));
    const fund = document.querySelector('#fund');
    const publish = document.querySelector('#publish');
    fund.scrollIntoView({ block: 'center' });
    const first = fund.getBoundingClientRect();
    fund.dispatchEvent(new MouseEvent('click', {
      bubbles: true, detail: 1, clientX: first.left + 20, clientY: first.top + 20,
    }));
    const next = publish.getBoundingClientRect();
    const target = document.elementFromPoint(next.right - 20, next.top + 20);
    target.dispatchEvent(new MouseEvent('click', {
      bubbles: true, detail: 1, clientX: next.right - 20, clientY: next.top + 20,
    }));
    return document.querySelector('#policy').textContent;
  });
  assert.match(result, /Locked · Shared decision/);
});

test('three offset taps in one burst leave the payment check empty', async t => {
  const p = await openDemo(t, '', true);
  await p.setViewportSize({ width: 375, height: 812 });
  for (const name of [/Commit 100/, /Verify enrollment/, /Deliver form/])
    await p.getByRole('button', { name }).press('Enter');
  const button = p.getByRole('button', { name: /Approve work/ });
  await button.scrollIntoViewIfNeeded();
  const { x, y, width, height } = await button.boundingBox();
  await p.clock.install();
  await p.clock.pauseAt(new Date(Date.now() + 1000));
  for (const offset of [0, 14, -16]) {
    await p.touchscreen.tap(x + width / 2, y + height / 2 + offset);
    await p.clock.fastForward(300);
  }
  assert.equal(await p.textContent('#reserved'), '80');
  assert(!await p.getByRole('checkbox').isChecked());
  assert(await p.getByRole('button', { name: /Confirm payment/ }).isDisabled());
});
