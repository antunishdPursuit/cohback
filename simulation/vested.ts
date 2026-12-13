// Apache-2.0, ContractsLibrary 34747a100eb1be1c0477eec2ff09c2e76b9c614e
// Extracted vestedQuantity only, without transaction builder dependencies.
// Source: offchain/meshjs/lib/src/vesting/datum.ts. See ../LICENSE.
export function vestedQuantity(
  total: bigint,
  start: number,
  end: number,
  now: number,
): bigint {
  if (now <= start) return 0n;
  if (now >= end) return total;
  return (total * BigInt(now - start)) / BigInt(end - start);
}
