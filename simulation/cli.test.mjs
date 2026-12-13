import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('./cli.mjs', import.meta.url));
const setup = 'schedule manager ari 100 1000 2000\n';
const mid = setup + 'at 1500\n';

function run(input, errors = []) {
  const result = spawnSync(process.execPath, [cli], { input, encoding: 'utf8', timeout: 5000 });
  assert.ifError(result.error);
  assert.equal(result.status, errors.length ? 1 : 0, result.stderr);
  assert.deepEqual(result.stderr.split('\n').filter(Boolean), errors.map(x => 'Rejected: ' + x));
  assert.match(result.stdout, /OFFLINE SIMULATION/);
  return [...result.stdout.matchAll(/^Locked (\d+)  \|  Available (\d+)  \|  Claimed (\d+)$/gm)]
    .map(match => match.slice(1).join('/'));
}

test('demo covers before start, partial claim and final payout', () => {
  const demo = readFileSync(new URL('./demo.txt', import.meta.url), 'utf8');
  assert.deepEqual(run(demo), [
    '100/0/0', '100/0/0', '50/50/0', '50/30/20', '0/80/20', '0/0/100',
  ]);
});

test('nothing can be claimed before or at start', () => {
  const error = 'Claim exceeds available tokens.';
  assert.deepEqual(run(setup + 'at 999\nclaim ari 1 early\nat 1000\nclaim ari 1 start\nshow',
    [error, error]), Array(4).fill('100/0/0'));
});

test('manager and another contributor cannot claim, failed requests change nothing', () => {
  const error = 'Only the contributor can claim.';
  assert.equal(run(mid + 'claim manager 20 x\nclaim jo 20 y\nshow', [error, error]).at(-1), '50/50/0');
});

test('a repeated request ID cannot consume even an available balance', () => {
  assert.deepEqual(run(mid + 'claim ari 20 abc\nclaim ari 20 abc\nshow\nat 2000\nclaim ari 20 abc\nshow',
    Array(2).fill('Request already claimed.')).slice(-4), ['50/30/20','50/30/20','0/80/20','0/80/20']);
});

test('new request IDs still respect available balance at midpoint and end', () => {
  assert.equal(run(mid + 'claim ari 50 a\nclaim ari 1 b\nat 2000\nclaim ari 50 b\nclaim ari 1 c\nshow',
    Array(2).fill('Claim exceeds available tokens.')).at(-1), '0/0/100');
});

test('one manager, one fixed schedule, monotonic clock', () => {
  assert.equal(run('schedule jo ari 10 0 9\nschedule manager ari 10 5 5\n' + mid + setup + 'at 1499\nshow', [
    'Only the manager can schedule.', 'End must be later than start.',
    'A grant is already scheduled. Start a new session for another.',
    'The clock cannot move backward.',
  ]).at(-1), '50/50/0');
});

test('rejects negative, zero and fractional amounts', () => {
  assert.equal(run(mid + 'claim ari -1 a\nclaim ari 0 b\nclaim ari 0.1 c\nshow',
    Array(3).fill('Use a positive integer of up to 36 digits.')).at(-1), '50/50/0');
});

test('new schedule rounds down with exact integer arithmetic', () => {
  assert.deepEqual(run('schedule manager kim 9007199254740993 7 17\nat 12\nclaim kim 1 c\nat 18'), [
    '9007199254740993/0/0','4503599627370497/4503599627370496/0',
    '4503599627370497/4503599627370495/1','0/9007199254740992/1',
  ]);
});
