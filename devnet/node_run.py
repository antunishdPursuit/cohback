"""One rootless, network-disabled node. Only /work is shared with the host."""
import hashlib
import json
import re
import subprocess
import tarfile
import time
from contextlib import contextmanager
from urllib.parse import urlparse

MAGIC = 7290461
ARCHIVE_SHA = '3b638c87448bf08d3680f9116ca92e876579b865c0540f8f33b5c586a02ebf8a'
NET = ['--testnet-magic', str(MAGIC)]
LINK = NET + ['--socket-path', '/tmp/node.socket']
OPTS = [
    '--pull=never', '--network=none', '--cpus=1.5', '--memory=2500m', '--pids-limit=160',
    '--read-only', '--cap-drop=all', '--security-opt=no-new-privileges', '--http-proxy=false',
    '-e', 'GHCRTS=-N1', '-e', 'PATH=/bin', '-e', 'HOME=/work', '-w', '/work',
    '-e', 'CARDANO_CLI=/bin/cardano-cli', '-e', 'CARDANO_NODE=/bin/cardano-node',
]


def pack(archive, target):
    """Copy three static executables into a scratch filesystem with container ownership."""
    with archive.open('rb') as source:
        sha = hashlib.sha256()
        for chunk in iter(lambda: source.read(1048576), b''):
            sha.update(chunk)
        if sha.hexdigest() != ARCHIVE_SHA:
            raise ValueError('Expected the official 11.1.3 Linux ARM64 archive')
        source.seek(0)
        with tarfile.open(fileobj=source, mode='r:gz') as release, tarfile.open(target, 'w') as out:
            for name in ['bin', 'tmp', 'work', 'etc']:
                item = tarfile.TarInfo(name)
                item.type, item.mode = tarfile.DIRTYPE, 0o700
                out.addfile(item)
            for name in ['cardano-cli', 'cardano-node', 'cardano-testnet']:
                item = tarfile.TarInfo('bin/' + name)
                member = release.getmember('./' + item.name)
                assert member.isfile()
                item.mode, item.size = 0o700, member.size
                out.addfile(item, release.extractfile(member))


class Node:
    def __init__(self, machine, root):
        self.pod = ['podman', '--connection', machine]
        connections = json.loads(self.call('system', 'connection', 'list', '--format', 'json'))
        [url] = [urlparse(c['URI']) for c in connections if c['Name'] == machine]
        if url.scheme != 'ssh' or url.hostname not in ('127.0.0.1', '::1') or url.username == 'root':
            raise ValueError('Use a local rootless Podman machine')
        self.root = root
        self.work = root / 'chain'

    def call(self, *args, check=True):
        proc = subprocess.run(self.pod + list(args), text=True, capture_output=True, timeout=90)
        if check and proc.returncode:
            raise RuntimeError(proc.stderr[:600] or 'Podman command failed')
        return proc.stdout.strip() if check else proc

    def cli(self, *args, check=True):
        return self.call('exec', self.cid, '/bin/cardano-cli', 'conway', *args, check=check)

    def tip(self):
        return json.loads(self.cli('query', 'tip', *LINK))

    def start(self, image):
        self.call('run', '--rm', *OPTS, '--timeout=60', '-v', str(self.root) + ':/work:rw',
                  image, '/bin/cardano-testnet', 'create-env', '--num-pool-nodes', '1',
                  '--testnet-magic', str(MAGIC), '--slot-length', '0.5', '--active-slots-coeff',
                  '0.5', '--epoch-length', '3000', '--output', '/work/chain')
        topology = 'node-data/node1/topology.json'
        peers = json.loads((self.work / topology).read_text())
        assert not peers['bootstrapPeers'] and peers['useLedgerAfterSlot'] == -1
        assert not any(r['accessPoints'] for r in peers['localRoots'] + peers['publicRoots'])
        genesis = json.loads((self.work / 'shelley-genesis.json').read_text())
        assert genesis['networkMagic'] == MAGIC and genesis['slotLength'] == 0.5
        pool = 'pools-keys/pool1/'
        return self.call(
            'run', '-d', *OPTS, '--timeout=420', '--stop-timeout=25', '--stop-signal=SIGINT',
            '-v', str(self.work) + ':/work:rw', image, '/bin/cardano-node', 'run',
            '--config', 'configuration.yaml', '--topology', topology, '--database-path', '/tmp/db',
            '--socket-path', '/tmp/node.socket', '--host-addr', '127.0.0.1', '--port', '3007',
            '--shelley-kes-key', pool + 'kes.skey', '--shelley-vrf-key', pool + 'vrf.skey',
            '--shelley-operational-certificate', pool + 'opcert.cert')

    @contextmanager
    def ledger(self, archive):
        packed = self.root / 'bin.tar'
        pack(archive, packed)
        image = self.call('import', '--message', 'Temporary First Mile test ' + self.root.name, str(packed))
        assert re.fullmatch(r'(sha256:)?[a-f0-9]{64}', image)
        try:
            packed.unlink()
            self.cid = self.start(image)
            assert re.fullmatch('[a-f0-9]{64}', self.cid)
            try:
                assert self.call('inspect', '--format', '{{.HostConfig.NetworkMode}}', self.cid) == 'none'
                for _ in range(45):
                    time.sleep(1)
                    try:
                        tip = self.tip()
                    except RuntimeError:
                        continue
                    if tip.get('block', 0) > 0:
                        assert tip['era'] == 'Conway'
                        yield self
                        return
                raise RuntimeError('No Conway blocks within startup window')
            finally:
                self.call('stop', '--time', '25', self.cid)
                logs = self.call('logs', '--tail', '40', self.cid, check=False)
                self.call('rm', self.cid)
                if 'ClosedDB' not in logs.stdout + logs.stderr:
                    raise RuntimeError('Missing clean node database close evidence')
        finally:
            self.call('image', 'rm', image)
