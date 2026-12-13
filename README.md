# Contributor grants

Local Aiken project generated with cardano-init 0.6.1. The validator is the
Apache-2.0 [ContractsLibrary reference wrapper](https://github.com/input-output-hk/contracts-library/blob/34747a100eb1be1c0477eec2ff09c2e76b9c614e/onchain/validators/linear_vesting.ak)
with contracts-library-aiken v0.2.0. See [the grant spec](spec/README.md).

With just 1.46.0 and Aiken 1.1.24 on PATH, run `just build` and `just test`.
The first build requires the two public dependencies in on-chain/aiken.toml.

## Offline simulation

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

`just test` runs six local Aiken checks and eight tests that launch the CLI.
For the CLI alone, run `node --test simulation/cli.test.mjs`. A batch with a
rejected command exits with code 1 after processing the remaining lines.

The CLI uses the extracted [vestedQuantity function](https://github.com/input-output-hk/contracts-library/blob/34747a100eb1be1c0477eec2ff09c2e76b9c614e/offchain/meshjs/lib/src/vesting/datum.ts)
under Apache-2.0. It calculates balances independently of the compiled validator.
There is no transaction builder, ledger or devnet in this demo.
