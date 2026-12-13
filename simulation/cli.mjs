import { createInterface } from 'node:readline';
import { vestedQuantity } from './vested.ts';

const help = [
  'schedule manager <contributor> <total> <start-ms> <end-ms>',
  'at <time-ms>    |    show    |    claim <contributor> <amount> <request-id>',
  'help            |    exit',
  'Example: schedule manager ari 100 1000 2000',
].join('\n');

function requireInput(valid, message) {
  if (!valid) throw new Error(message);
}

function time(value) {
  requireInput(/^(0|[1-9]\d*)$/.test(value) && Number.isSafeInteger(Number(value)),
    'Use a nonnegative safe integer time in milliseconds.');
  return Number(value);
}

function amount(value) {
  requireInput(/^[1-9]\d{0,35}$/.test(value), 'Use a positive integer of up to 36 digits.');
  return BigInt(value);
}

function label(value) {
  requireInput(/^[A-Za-z0-9_-]{1,32}$/.test(value), 'Use 1–32 letters, digits, underscores or hyphens.');
  return value;
}

// Exactly one in-memory grant per session. Names model roles, not proof of identity.
let grant;
let now = 0;
let claimed = 0n;
const receipts = new Set();

function balances() {
  const vested = vestedQuantity(grant.total, grant.start, grant.end, now);
  return { locked: grant.total - vested, available: vested - claimed };
}

function report() {
  const { locked, available } = balances();
  console.log(`${grant.owner} · ${grant.total} TEST · ${grant.start}–${grant.end} ms · now ${now} ms`);
  console.log(`Locked ${locked}  |  Available ${available}  |  Claimed ${claimed}`);
}

function execute([op, ...args]) {
  if (op === 'help') return console.log(help);
  if (op === 'schedule' && args.length === 5) {
    const [actor, owner, units, from, to] = args;
    requireInput(!grant, 'A grant is already scheduled. Start a new session for another.');
    requireInput(actor === 'manager', 'Only the manager can schedule.');
    requireInput(label(owner) !== 'manager', 'Choose a separate contributor.');
    const start = time(from), end = time(to);
    requireInput(start < end, 'End must be later than start.');
    grant = { owner, total: amount(units), start, end };
    return report();
  }
  requireInput(grant, 'Schedule a grant first. Type help for commands.');
  if (op === 'at' && args.length === 1) {
    const next = time(args[0]);
    requireInput(next >= now, 'The clock cannot move backward.');
    now = next;
  } else if (op === 'claim' && args.length === 3) {
    const [actor, units, id] = args;
    requireInput(actor === grant.owner, 'Only the contributor can claim.');
    requireInput(!receipts.has(label(id)), 'Request already claimed.');
    const quantity = amount(units);
    requireInput(quantity <= balances().available, 'Claim exceeds available tokens.');
    receipts.add(id);
    claimed += quantity;
    console.log(`Recorded ${id} · ${quantity} TEST`);
  } else {
    requireInput(op === 'show' && !args.length, 'Unknown command or argument count. Type help.');
  }
  report();
}

const terminal = Boolean(process.stdin.isTTY && process.stdout.isTTY);
const lines = createInterface({ input: process.stdin, output: process.stdout, terminal, prompt: 'grant> ' });
console.log('CONTRIBUTOR GRANT  /  OFFLINE SIMULATION  /  Test data only · Resets on exit');
if (terminal) {
  console.log(help);
  lines.prompt();
}
for await (const line of lines) {
  const command = line.trim();
  if (command === 'exit') break;
  if (command) {
    if (!terminal) console.log('grant> ' + command);
    try {
      execute(command.split(/\s+/));
    } catch (error) {
      console.error('Rejected: ' + error.message);
      if (!terminal) process.exitCode = 1;
    }
  }
  if (terminal) lines.prompt();
}
lines.close();
