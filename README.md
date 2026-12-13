# First Mile · Cohback

First Mile separates workshop travel from project pay. In the browser simulation,
a sponsor commits 100 test units. After selection, enrollment covers a 6-unit
round trip. Delivering a signup form with one passing test reserves 80 units.
If the mentor misses the deadline, the program reviewer can approve the work.
A separate confirmation pays the learner. The sponsor can reclaim only the
14 unused units. The [pitch](pitch.pdf) describes the business model.

## Run locally

Use Aiken 1.1.24, just 1.46, Node.js 24, Python 3.9+ with assertions enabled
and a desktop browser. The first build needs the two packages in
[the Aiken manifest](on-chain/aiken.toml).

```sh
just build
just test-local
just frontend
```

The [application](first-mile/applications/index.html) opens from disk. Choose
Shared decision and Outer area, publish the criteria and approve the same
eligible applicant as both roles. Verify enrollment, deliver the project and
simulate a missed deadline. Approve, check the recipient and amount, confirm
and refund the balance. Reload to restart. Roles and balances are simulated.
There is no preprod connection. The [fare planner](first-mile/planner/index.html)
keeps local-currency estimates separate from test units.

## Full test suite

Use a running rootless Linux ARM64 Podman machine with its SSH connection on
loopback, 1.5 CPUs and 2.5 GiB of memory available. Export `MACHINE` as its
connection name, `SCRATCH` as an absolute path to a shared directory outside
Git and `ARCHIVE` as the absolute path to the official [11.1.3 ARM64 archive](https://github.com/IntersectMBO/cardano-node/releases/download/11.1.3/cardano-node-11.1.3-linux-arm64.tar.gz).

```sh
just test
```

This runs the local tests and a network-isolated Conway node with temporary
keys and genesis funds. It checks the [80 TEST payment](spec/first-mile.md),
late mentor rejection, backup release and spent-input rejection.
Browser tests use Playwright 1.62.1 and Chrome on macOS via
`node --test first-mile/checks/browser.cjs`.

[cardano-init](https://github.com/input-output-hk/cardano-init) generated the scaffold.
The separate [vesting example](spec/README.md) uses [ContractsLibrary v0.2.0](https://github.com/input-output-hk/contracts-library/tree/34747a100eb1be1c0477eec2ff09c2e76b9c614e)
for its Apache-2.0 validator wrapper and vesting calculation.
