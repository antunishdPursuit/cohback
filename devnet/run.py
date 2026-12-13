"""Run only with project-local tools, an existing local VM and a scratch path outside Git."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import tempfile

from blocks import inclusion
from grant_e2e import fund, settle
from node_run import ARCHIVE_SHA, MAGIC, Node


def receipts(node, state, payout):
    view = json.loads(node.call('exec', node.cid, '/bin/cardano-cli', 'debug', 'transaction',
                                'view', '--tx-file', 'reviewer.tx', '--output-json'))
    assert view['inputs'] == [state['ref']]
    assert view['required signers (payment key hashes needed for scripts)'] == [state['roles']['reviewer']]
    ids = [state['ref'][:64], payout[:64]]
    chunks = node.root / 'blocks'
    node.call('cp', node.cid + ':/tmp/db/immutable', str(chunks))
    blocks = inclusion(chunks, ids)
    logs = node.call('logs', node.cid, check=False)
    logs.check_returncode()
    forged = {}
    for line in (logs.stdout + logs.stderr).splitlines():
        if not line.startswith('{'):
            continue
        event = json.loads(line)
        if event.get('ns') == 'Forge.Loop.ForgedBlock':
            row = event['data']
            forged[row['block']] = (row['blockNo'], row['slot'])
    for record in blocks.values():
        assert forged[record['hash']] == (record['height'], record['slot'])
    assert blocks[ids[0]]['slot'] < state['slot'] <= blocks[ids[1]]['slot']
    return {
        'network': 'private Conway', 'magic': MAGIC, 'networkMode': 'none', 'pools': 1,
        'nodeRelease': '11.1.3', 'linuxArm64ArchiveSha256': ARCHIVE_SHA,
        'systemStartMs': state['start'], 'slotMs': 500, 'handoffSlot': state['slot'],
        'deadlineMs': state['deadline'], 'reservation': state['ref'], 'payout': payout,
        'policy': state['policy'], 'asset': 'TEST', 'quantity': 80,
        'reservationLovelace': 12000000, 'payoutLovelace': 9500000, 'feeLovelace': 2500000,
        'learnerAddressMatched': True, 'soleInputConsumed': True, 'immutableUTxOChecked': True,
        'wrongReviewer': 'ValidationTagMismatch / PlutusFailure, reservation preserved',
        'replay': 'ConwayMempoolFailure / All inputs are spent',
        'inclusion': blocks,
    }


if __name__ == '__main__':
    if not __debug__:
        raise SystemExit('Assertions must be enabled')
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('--machine', required=True)
    args.add_argument('--scratch', type=Path, required=True)
    args.add_argument('--archive', type=Path, required=True)
    settings = args.parse_args()
    root = Path(__file__).resolve().parents[1]
    scratch = settings.scratch.resolve(strict=True)
    if any((p / '.git').exists() for p in [scratch, *scratch.parents]) or root in scratch.parents:
        raise SystemExit('Scratch must be outside the checkout')
    bp = root / 'blueprint/plutus.json'
    if not bp.is_file():
        raise SystemExit('Build the blueprint first with just build')
    digest = hashlib.sha256(bp.read_bytes()).hexdigest()
    os.umask(0o077)
    with tempfile.TemporaryDirectory(prefix='fm-test-', dir=scratch) as path:
        with Node(settings.machine, Path(path)).ledger(settings.archive) as node:
            state = fund(node, bp)
            proof = receipts(node, state, settle(node, state))
            proof['blueprintSha256'] = digest
    proof['cleanShutdown'] = True
    print(json.dumps(proof, indent=2))
