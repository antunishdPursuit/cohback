const { test } = require('node:test');
const assert = require('node:assert/strict');
const { quote, plan } = require('./fares.js');
const testFare = quote('lisbon', 'test');

test('100 fictional units, one complete round trip per student', () => {
  for (const [strategy, center, outer, left] of [
    ['center', 20n, 0n, 0n], ['outer', 0n, 16n, 400n], ['mixed', 14n, 5n, 0n],
  ]) {
    const p = plan(testFare, '100', strategy, '5');
    assert.deepEqual(p, { center, outer, cost: 10000n - left, left, shortfall: 0n });
  }
});

test('unaffordable minimum leaves all funds untouched, never substitutes center riders', () => {
  assert.deepEqual(plan(testFare, '29.99', 'mixed', '5'),
    { center: 0n, outer: 0n, cost: 0n, left: 2999n, shortfall: 1n });
  assert.equal(plan(testFare, '30', 'mixed', '5').outer, 5n);
  assert.equal(plan(testFare, '100', 'mixed', '0').center, 20n);
  assert.equal(plan(testFare, '4.99', 'center').left, 499n);
  assert.equal(plan(testFare, '0', 'outer').cost, 0n);
});

test('rejects ambiguous amounts, invalid headcounts and unknown cities', () => {
  for (const value of ['', '-1', '1.001', '2e3', '1,000.00', 'abc'])
    assert.throws(() => plan(testFare, value, 'center'), /budget/);
  for (const n of ['-1', '', '0.5']) assert.throws(() => plan(testFare, '100', 'mixed', n), /whole/);
  assert.throws(() => quote('other', 'local'), /manually/);
});

test('two adult legs per city, including the cheaper Buenos Aires train', () => {
  for (const [city, currency, center, outer] of [
    ['buenosAires', 'ARS', 393200n, 158000n], ['montevideo', 'UYU', 10400n, 22000n],
    ['lisbon', 'EUR', 380n, 510n], ['madrid', 'EUR', 400n, 520n],
  ]) {
    const rate = quote(city, 'local');
    assert.deepEqual(rate, { currency, center, outer });
    const p = plan(rate, '10000', 'mixed', '2');
    assert.equal(p.outer, 2n);
    assert.equal(p.center * center + 2n * outer + p.left, 1000000n);
    assert(p.left >= 0n && p.left < center);
  }
});

test('integer cents and decimal commas preserve exact fare boundaries', () => {
  const fare = quote('lisbon', 'local');
  assert.equal(plan(fare, '15,30', 'outer').outer, 3n);
  assert.equal(plan(fare, '15.29', 'outer').left, 509n);
});
