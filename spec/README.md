# One contributor grant

The manager schedules a fixed amount of one fictional token for one contributor.
The schedule is immutable. A claim requires the beneficiary and cannot release
unvested tokens. At time t, vested units equal the total times the fraction of
the duration elapsed, rounded down and bounded by zero and the total.
Locked = total − vested. Available = vested − claimed. The three buckets sum to the total.

The Aiken validator uses ContractsLibrary v0.2.0 [linear vesting](https://github.com/input-output-hk/contracts-library/blob/34747a100eb1be1c0477eec2ff09c2e76b9c614e/docs/vesting/spec.md).
A lock uses an inline datum with beneficiary, locker, asset bundle, start, end
and later recovery time. Claim uses the lower validity bound and preserves any
required remainder at the same address with unchanged datum. Cancel lets the
locker recover after the recovery time. No minting policy is implemented here.

The local simulation models only scheduling, viewing and claiming. Its clock,
role labels and request IDs are fixtures. It does not create transactions,
model fees, cancel grants or enforce signatures.

See [First Mile](first-mile.md) for the independent reviewed payout example.
