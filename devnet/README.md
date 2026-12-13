# Private Conway ledger test

This test runs one block-producing Cardano node with a new genesis and a temporary set of signing keys. It checks the existing First Mile 80 TEST payout. The acceptance of work, sponsor funding, attendance, travel and refunds remain browser simulations.

## Prerequisites

- Python 3.9 or later with assertions enabled, Aiken v1.1.24+bacbeb3, just 1.46.0 and existing build dependencies. Use the repository's normal build to generate `blueprint/plutus.json`.
- A running local rootless Linux ARM64 Podman machine accessible over loopback, with the scratch directory shared. Tested with Podman 6.2.1 on macOS. Allow 1.5 CPUs, 2.5 GiB memory and space for the temporary image and database.
- A local copy of [Intersect cardano-node 11.1.3](https://github.com/IntersectMBO/cardano-node/releases/tag/11.1.3), specifically `cardano-node-11.1.3-linux-arm64.tar.gz`. The runner checks the [release checksum](https://github.com/IntersectMBO/cardano-node/releases/download/11.1.3/cardano-node-11.1.3-sha256sums.txt) before extracting only the three static executables. No Dockerfile, registry pull, host wallet or provider key is needed.

## Run

From the project root, set `MACHINE` to the existing local Podman machine name, `SCRATCH` to an existing private directory outside Git and `ARCHIVE` to the local archive path. Use absolute paths. Run the devnet test separately from the default unit tests.

```sh
just build
just test
python3 -B devnet/test_receipt.py
python3 -B devnet/run.py --machine "$MACHINE" --scratch "$SCRATCH" --archive "$ARCHIVE"
```

The test rejects a non-loopback Podman destination. The node uses container network mode `none`, loopback only, no published ports, no peers, magic 7290461 and 500 ms slots. The CLI uses the node's Unix socket inside the container. The container has a 420-second lifetime limit. The runner creates a private temporary working directory and removes its node, image and keys after the run. Do not interrupt the VM. If the VM goes offline, check for leftover test resources before rerunning.

## Expected evidence

1. The temporary issuer mints 80 TEST. The reservation contains those tokens and 12,000,000 local lovelace. The script uses the generated blueprint with separate learner, mentor, backup, policy and deadline parameters. The ignored datum is inline unit. The release constructor comes from the blueprint.
2. A late mentor signature fails phase-two Plutus evaluation. The input remains available. The backup signs a transaction with a validity range starting at the handoff slot. The script permits one input and one payout.
3. The immutable output to the generated learner address contains 80 TEST and 9,500,000 lovelace. A fixed 2,500,000 local lovelace covers the fee in this fixture. The original input is absent. Resubmitting the payout fails mempool admission because the input is spent.
4. The JSON receipt records both transaction IDs, block heights, slots and header hashes. The test hashes original transaction bodies and headers in the pinned node's private Conway chunks and checks the node's forge records. The small CBOR reader is scoped to these test chunks. A successful run also checks the database close event.

IDs vary with each genesis. No public explorer, preprod deployment, browser wallet integration, production fee model or continuous integration result is implied.
