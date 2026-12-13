"""Apply the actual payout blueprint and spend a reservation on a private Conway ledger."""
import json
import subprocess
import time
from datetime import datetime

from node_run import LINK, NET


def apply_blueprint(work, data, roles, policy, deadline):
    bp = json.loads(data.read_text())
    val = next(v for v in bp['validators'] if v['title'] == 'project_payment.project_payment.spend')
    assert bp['preamble']['plutusVersion'] == 'v3'
    assert [p['title'] for p in val['parameters']] == ['learner', 'mentor', 'reviewer', 'policy', 'deadline']
    assert val['datum']['schema']['$ref'] == '#/definitions/Data'
    [release] = bp['definitions']['project_payment/Action']['anyOf']
    assert release['title'] == 'Release' and release['fields'] == []
    (work / 'release.json').write_text(json.dumps({'constructor': release['index'], 'fields': []}))
    # The validator ignores the datum. Supply unit as inline Data.
    (work / 'datum.json').write_text('{"constructor":0,"fields":[]}')
    values = [roles[r] for r in ('learner', 'mentor', 'reviewer')] + [policy]
    assert all(len(v) == 56 for v in values)
    params = ['581c' + v for v in values] + ['1b' + format(deadline, '016x')]
    flags = ['-m', 'project_payment', '-v', 'project_payment']
    for i, param in enumerate(params):
        out = work / ('plutus.json' if i == 4 else f'applied{i}.json')
        subprocess.run(['aiken', 'blueprint', 'apply', '-i', data, '-o', out, *flags, param],
                       cwd=work, capture_output=True, check=True, timeout=15)
        data = out
    script = subprocess.check_output(['aiken', 'blueprint', 'convert', *flags], cwd=work, timeout=15)
    assert json.loads(script)['type'] == 'PlutusScriptV3'
    (work / 'payout.plutus').write_bytes(script)


def query(node, option, ref, immutable=False):
    at = ['--immutable-tip'] if immutable else []
    return json.loads(node.cli('query', 'utxo', *LINK, *at, option, ref, '--out-file', '/dev/stdout'))


def wait(node, ref, immutable=False):
    for _ in range(65):
        rows = query(node, '--tx-in', ref, immutable)
        if ref in rows:
            return rows[ref]
        time.sleep(.5)
    raise RuntimeError('UTxO never confirmed')


def sign(node, name, *keys):
    witnesses = [x for k in keys for x in ('--signing-key-file', k + '.skey')]
    node.cli('transaction', 'sign', '--tx-body-file', name + '.body', *witnesses, *NET,
             '--out-file', name + '.tx')
    return node.cli('transaction', 'txid', '--tx-file', name + '.tx', '--output-text')


def submit(node, name):
    return node.cli('transaction', 'submit', *LINK, '--tx-file', name + '.tx', check=False)


def fund(node, blueprint):
    cli, work = node.cli, node.work
    roles = {}
    for name in ('learner', 'mentor', 'reviewer', 'issuer'):
        cli('address', 'key-gen', '--verification-key-file', name + '.vkey', '--signing-key-file', name + '.skey')
        roles[name] = cli('address', 'key-hash', '--payment-verification-key-file', name + '.vkey')
    assert len(set(roles.values())) == 4
    (work / 'policy.json').write_text(json.dumps({'type': 'sig', 'keyHash': roles['issuer']}))
    policy = cli('transaction', 'policyid', '--script-file', 'policy.json')
    wallet = 'utxo-keys/utxo1/utxo'

    def addr(name):
        return cli('address', 'build', '--payment-verification-key-file', name + '.vkey', *NET)

    sender = addr(wallet)
    [(utx, row)] = query(node, '--address', sender).items()
    change = row['value']['lovelace'] - 13000000
    [collateral] = query(node, '--address', addr('utxo-keys/utxo2/utxo'))
    genesis = json.loads((work / 'shelley-genesis.json').read_text())
    start = int(datetime.fromisoformat(genesis['systemStart'].replace('Z', '+00:00')).timestamp() * 1000)
    slot = node.tip()['slot'] + 30
    deadline = start + slot * 500
    apply_blueprint(work, blueprint, roles, policy, deadline)
    script = cli('address', 'build', '--payment-script-file', 'payout.plutus', *NET)
    asset = '80 ' + policy + '.54455354'
    cli('query', 'protocol-parameters', *LINK, '--out-file', 'params.json')
    cli('transaction', 'build-raw', '--tx-in', utx, '--tx-out', script + '+12000000+' + asset,
        '--tx-out-inline-datum-file', 'datum.json', '--tx-out', sender + '+' + str(change),
        '--mint', asset, '--mint-script-file', 'policy.json', '--fee', '1000000', '--out-file', 'fund.body')
    ref = sign(node, 'fund', wallet, 'issuer') + '#0'
    submit(node, 'fund').check_returncode()
    locked = wait(node, ref)
    assert locked['address'] == script and locked['value'] == {'lovelace': 12000000, policy: {'54455354': 80}}
    assert locked['inlineDatum'] == {'constructor': 0, 'fields': []}
    return dict(policy=policy, ref=ref, collateral=collateral, slot=slot, deadline=deadline,
                learner=addr('learner'), start=start, roles=roles, asset=asset)


def settle(node, s):
    for _ in range(50):
        current = node.tip()
        if current['slot'] >= s['slot']:
            break
        time.sleep(.5)
    assert current['slot'] >= s['slot']
    for role in ('mentor', 'reviewer'):
        node.cli('transaction', 'build-raw', '--tx-in', s['ref'], '--tx-in-script-file', 'payout.plutus',
                 '--tx-in-inline-datum-present', '--tx-in-redeemer-file', 'release.json',
                 '--tx-in-execution-units', '(5000000000,10000000)', '--tx-in-collateral', s['collateral'],
                 '--required-signer-hash', s['roles'][role], '--tx-out', s['learner'] + '+9500000+' + s['asset'],
                 '--fee', '2500000', '--invalid-before', str(s['slot']), '--invalid-hereafter',
                 str(current['slot'] + 600), '--protocol-params-file', 'params.json', '--out-file', role + '.body')
        txid = sign(node, role, role, 'utxo-keys/utxo2/utxo')
        result = submit(node, role)
        if role == 'mentor':
            assert result.returncode and 'ValidationTagMismatch' in result.stderr and 'PlutusFailure' in result.stderr
            assert s['ref'] in query(node, '--tx-in', s['ref'])
        else:
            result.check_returncode()
    dst = txid + '#0'
    payout = wait(node, dst, immutable=True)
    assert payout['address'] == s['learner']
    assert payout['value'] == {'lovelace': 9500000, s['policy']: {'54455354': 80}}
    assert not query(node, '--tx-in', s['ref'], immutable=True)
    replay = submit(node, 'reviewer')
    assert replay.returncode and 'ConwayMempoolFailure' in replay.stderr and 'All inputs are spent' in replay.stderr
    assert list(query(node, '--address', s['learner'])) == [dst]
    return dst
