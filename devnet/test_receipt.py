"""Small parser and isolation checks. No Podman, network, keys or transactions."""
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from blocks import digest, inclusion
from node_run import Node, pack


class Evidence(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)

    def test_reject_wrong_archive_before_import(self):
        source = self.root / 'fixture'
        source.write_bytes(b'unverified')
        with self.assertRaises(ValueError):
            pack(source, self.root / 'image.tar')
        self.assertFalse((self.root / 'image.tar').exists())

    def test_reject_nonlocal_connection(self):
        example = '[{"Name":"test","URI":"ssh://user@example.invalid:2222"}]'
        with patch.object(Node, 'call', return_value=example):
            with self.assertRaises(ValueError):
                Node('test', self.root)

    def test_preserve_original_cbor_and_exclude_invalid_transactions(self):
        # Minimal parser input. An indefinite map would hash differently if normalized.
        header = bytes.fromhex('828202186440')
        body = bytes.fromhex('bf0001ff')
        txid = digest(body)
        chunk = self.root / '00000.chunk'
        prefix = bytes.fromhex('820785') + header + b'\x81' + body + bytes.fromhex('80a0')
        chunk.write_bytes(prefix + b'\x80')
        self.assertEqual(inclusion(self.root, [txid])[txid], {
            'height': 2, 'slot': 100, 'hash': digest(header), 'txIndex': 0,
        })
        with self.assertRaises(AssertionError):
            inclusion(self.root, ['ff' * 32])
        chunk.write_bytes(prefix + bytes.fromhex('8100'))
        with self.assertRaises(AssertionError):
            inclusion(self.root, [txid])


if __name__ == '__main__':
    unittest.main()
