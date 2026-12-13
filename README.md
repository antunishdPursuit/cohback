# Cohback · First Mile

From the checkout on this Mac, open the offline demo in one command.

```sh
open first-mile/index.html
```

## Paid project applications

Open [paid applications](first-mile/applications/index.html). The sponsor
proposes a mode and an optional event preference before funding. The organizer
publishes those fixed terms before applications appear. Pick a beginner plan,
set availability and review as organizer. Restart to change the published rules.

- **Organizer decides** is the default. The sponsor sees the result without a
  vote. Only the organizer confirms the top recommendation.
- **Shared decision** requires separate organizer and sponsor approvals of
  the same nominee, in either order. Switch roles with **Act as**. Disagreement
  pauses the decision. Revisiting clears both votes. Choose the plan with a test
  to try switching between A and B, who then tie for first. The next eligible
  waitlist candidate updates when the nominee changes.

The single opening pays 80 test units. Availability by Friday is required.
The fixture reviewer awards one point each for a build step and a specific
test case. Verified participation in the chosen event breaks ties within a
tier only. Remaining ties use the fixed sample order A–G for the initial
recommendation. A shared nomination can change only within that leading tie.

With the first plan and availability checked, A leads. The next eligible
student is B by default, C for the forms workshop and D for the testing lab.
In the forms example C checked in, D participated remotely, E only RSVP’d and
F has an unfinished check-in. In the testing example F only self-reported.
These are synthetic organizer records. The browser simulates roles and the
policy lock. No real verification, offer, message or payment occurs.

Run `node --test first-mile/applications/selection.test.cjs` for the ranking,
eligibility, locking and confirmation tests.

## Sponsor Fare Planner

Open [the travel planner](first-mile/planner/index.html) directly or use the
**Sponsor Fare Planner** link in First Mile. It opens a separate tab and has
no access to grant funds. A trip includes travel to the event and back for
one student. Venue and date are optional labels.

The default uses fictional round trips of 5 center units or 6 outer units.
With a budget of 100, center only covers 20 students. Outer only covers 16
and leaves 4. Set the outer minimum to 5 to cover 5 outer and 14 center
students. If the minimum is unaffordable, the planner shows the shortfall
and allocates nothing. Otherwise it fills only whole center trips after the
requested outer trips. The sponsor keeps every unused unit.

Choose **Published local fares** for fixed adult fare examples checked
December 13, 2026 UTC. Enter a budget in the displayed currency. The planner
clears the amount when the currency changes and calculates in integer minor
units. Each route links to its source. Verify actual travel dates, routes,
transfers and card fees separately. No live quotes, exchange rates or payouts.

Choose **Direct fare bands** to compare two known, independent return routes.
Both directions must use the same adult fare. Select **Transfer or missing fare**
to stop the calculation if the journey is unsupported. No stop pairs are inferred.

- Lisbon compares one [Metro ticket](https://www.metrolisboa.pt/en/buy/) each
  way with the selected [CP urban train band](https://www.cp.pt/info/documents/d/cp/precos-comboios-urbanos-lisboa-1)
  in EUR. [Network coverage](https://go.tmlmobilidade.pt/hub/docs/coverage)
  does not establish prices. Four CP zones cost EUR 5.10 return.
- Buenos Aires compares two Subte rides in the first 20 monthly journeys
  with two direct rail rides in a chosen section. Select the actual
  [SUBE registration rate](https://www.argentina.gob.ar/redsube/tarifas-de-transporte-publico-amba)
  in ARS. Section 3 costs ARS 1,580 registered or 3,160 unregistered return.
  [BA Data](https://data.buenosaires.gob.ar/es_AR/dataset/subte-gtfs) reports
  suspended API and GTFS datasets. Use the dated comparison for other cities.

Run `node --test first-mile/planner/fares.test.cjs` to check allocations,
rounding, minimums, invalid input and the four pairs of fares.

## Single-learner grant

Choose one workshop before committing 100 test units. Funding locks the location.
The operator pays the fare at enrollment before travel. These are fictional
examples. Citizenship has no effect. No real prices or exchange rates are used.

| Workshop | Fare | Project | Unused | Refund if leaving before delivery |
|---|---:|---:|---:|---:|
| Buenos Aires, Argentina | 5 | 80 | 15 | 95 |
| Montevideo, Uruguay | 6 | 80 | 14 | 94 |
| Lisbon, Portugal | 5 | 80 | 15 | 95 |
| Madrid, Spain | 6 | 80 | 14 | 94 |

Deliver a working signup form and one passing test to reserve 80. Jo can
approve before day 3 at 17:00. Choose **Simulate a missed deadline** for
Mina to take over then. After confirmation, the sponsor can reclaim only
the unused 15 or 14. **Restart demo** clears the session.

**Withdraw as learner** before delivery to free the project allocation too.
The learner always keeps the fare. Withdrawal after delivery preserves earned pay.
The shared view is local to one tab. It uses scripted roles and a fixed clock.
No identity checks, learner records, wallets or real transfers are involved.

Run `node --test first-mile/grant.test.cjs` for the 12 workflow tests.
They check both reviews, the exact deadline, withdrawal before and after
delivery, fixed amounts and recipients, one release per payment and conservation
at every step. Wrong roles, premature confirmations, repeat payouts and refunds
of earned amounts must fail without moving funds.

### Local validator and limits

The separate [project payout validator](spec/first-mile.md) tests one reserved
80-unit input. Seven Aiken fixtures accept Jo before the cutoff and Mina from
the cutoff onward. They reject early program approval, late mentor approval,
a time range across the cutoff, a different payee or a changed amount.
Reviewers attest completion. The script cannot inspect the work or authenticate
browser actions. The browser does not call the validator.

Run `../run test` from this Mac checkout for all 52 checks, including the
original 14 vesting checks. For a fresh offline rebuild of the local commit,
run `../verify-offline`. Both use the private project tools outside Git.

Five additional browser checks run with `node --test first-mile/checks/browser.cjs`
when Playwright 1.62.1 is available to Node and Chrome is installed on this Mac.
They use a temporary, offline browser profile.

The Aiken example cannot authenticate the roles above. It checks a synthetic
single-input payout, amount, payee, signer window and fee balance. It does
not cap fees or enforce uniqueness across multiple funded outputs.

Before preprod, implement funding, access and refund transactions, connect
authenticated test signers and verify the full lifecycle on a local devnet.
A preprod client would need a documented launch command, network checks,
an external provider key, a blank example configuration and verified script
addresses and policy IDs. No deployment or submission is included. Eligibility
and the original kickoff repository remain unverified. An entry would also
need verified public history from inception, team details, a business pitch
and a valid final submission for the registered project.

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
