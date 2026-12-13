# Cohback · First Mile

From the checkout on this Mac, open the offline demo in one command.

```sh
open first-mile/index.html
```

The sponsor commits 100 fictional units. The operator verifies enrollment and
pays 20 before the first travel expense. Deliver the signup form and test to
reserve 80. Jo can approve before day 3 at 17:00. Choose **Simulate a missed
deadline** to hand review to Mina at that instant. Approval releases the payment.
Confirmation records the payout. **Restart demo** clears the session.

Try **Withdraw as learner** before delivery. Only the unused 80 can return to
the sponsor. After delivery, withdrawal preserves all earned pay through review.
The shared view is local to one tab. It uses scripted roles and a fixed clock.
No identity checks, learner records, wallets or real transfers are involved.

Run `node --test first-mile/grant.test.cjs` for the seven workflow tests.
They check both reviews, the exact deadline, withdrawal before and after
delivery, fixed amounts and recipients, one release per payment and conservation
at every step. Wrong roles, premature confirmations, repeat payouts and refunds
of earned amounts must fail without moving funds.

The earlier vesting contract releases value by time. It cannot decide whether
a mentor accepted a deliverable. Its separate demo is preserved below.

## Contributor grant vesting

Local Aiken project generated with cardano-init 0.6.1. The validator is the
Apache-2.0 [ContractsLibrary reference wrapper](https://github.com/input-output-hk/contracts-library/blob/34747a100eb1be1c0477eec2ff09c2e76b9c614e/onchain/validators/linear_vesting.ak)
with contracts-library-aiken v0.2.0. See [the grant spec](spec/README.md).

With just 1.46.0 and Aiken 1.1.24 on PATH, run `just build` and `just test`.
The first build requires the two public dependencies in on-chain/aiken.toml.

### Offline vesting simulation

Use Node 24.22.3. No package installation or network connection is needed.

```sh
node simulation/cli.mjs < simulation/demo.txt
node simulation/cli.mjs
```

Enter one command per line. Times are integer milliseconds on a simulated clock
starting at zero. The clock only moves forward. Grant amounts are whole TEST
units. Contributor names and request IDs are case-sensitive.

```text
schedule manager ari 100 1000 2000
at 1500
claim ari 20 first
show
at 2000
claim ari 80 final
exit
```

At midpoint after the first claim, expect 50 locked, 30 available and 20 claimed.
Use a new ID for each claim. Reusing an accepted ID fails even if enough tokens
remain. The simulator rejects overclaims and claims from any other name.
These names are fixtures. Anyone at the keyboard can play any role. Session
state disappears on exit. No wallets, keys or blockchain calls are involved.

The vesting suite includes six Aiken checks and eight CLI tests.
For the CLI alone, run `node --test simulation/cli.test.mjs`. A batch with a
rejected command exits with code 1 after processing the remaining lines.

The CLI uses the extracted [vestedQuantity function](https://github.com/input-output-hk/contracts-library/blob/34747a100eb1be1c0477eec2ff09c2e76b9c614e/offchain/meshjs/lib/src/vesting/datum.ts)
under Apache-2.0. It calculates balances independently of the compiled validator.
There is no transaction builder, ledger or devnet in this demo.
