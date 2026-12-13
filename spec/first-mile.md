# First Mile project payout

The sponsor funds 100 test units. The workshop fare is paid once at enrollment.
The 80-unit project allocation is separate. Unused units are held until project
confirmation or withdrawal before delivery. Only then may the sponsor reclaim
the unpaid balance once. Refunds never reduce an existing payment.
A learner who leaves before delivering keeps access but frees the project allocation.
The fixture assumes a complete deliverable. Delivery reserves the 80 even during
a late review. Only confirmation counts it as paid. A reserved or paid amount
is never eligible for a sponsor refund.

## Location examples

The [event listing](https://luma.com/nbz5nwo6) connects the hosts to the Buenos
Aires community. [Robertino Martinez’s professional profile](https://pt.linkedin.com/in/robertino-martinez)
lists Portugal. Uruguay and Spain are nearby examples. These links explain the
sample regions only. No nationality, workshop registration or fare is inferred.

For future real fares, record workshop city and date, transport mode, number of
legs, local fare source, currency and effective date. Only convert currencies
when a sponsor explicitly sets the currencies, exchange rate and caps. The
offline fixtures use no location lookup, map or pricing service.

## Separate Aiken fixture

Start with one already reserved output holding 80 TEST and a base currency
deposit. A project payout spends that output once. Script parameters bind the
test policy, learner, mentor, program reviewer and review deadline in milliseconds.
The learner, mentor and program reviewer must have three distinct verification key hashes.
A release requires the mentor for a validity interval wholly before the deadline.
At or after the deadline only the program reviewer may authorize the release.
An interval crossing the boundary is ambiguous and fails. The reviewer's signature
attests acceptance of the work. The script has no way to inspect the work itself.

One input and one output simplify the fixture. The output must pay the fixed learner
all 80 TEST under the same policy. Only the fee can reduce the base currency.
No mint, refund or continuation is permitted here. Replay prevention for a spent
output requires a ledger. Local tests only check transaction shapes and roles.

This fixture does not implement funding, access payment, withdrawal, refunds,
disputes, wallet signing, fee estimation or ledger submission. It is independent
of both the browser state and the earlier time-vesting example.
