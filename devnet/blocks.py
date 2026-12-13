"""Extract original CBOR slices from pinned Conway immutable chunks without re-encoding."""
from hashlib import blake2b


def head(b, i):
    (major, n) = divmod(b[i], 32)
    i += 1
    if n < 24:
        return (major, n, i)
    if n == 31:
        return (major, None, i)
    if n > 27:
        raise ValueError('invalid CBOR head')
    size = 1 << (n - 24)
    return (major, int.from_bytes(b[i:i + size], 'big'), i + size)


def end(b, i):
    (kind, n, i) = head(b, i)
    if n is None:
        while b[i] != 255:
            i = end(b, i)
        return i + 1
    if kind in (2, 3):
        return i + n
    # Arrays have n elements, maps have n pairs, and a tag wraps one value.
    count = n if kind == 4 else 2 * n if kind == 5 else 1 if kind == 6 else 0
    for _ in range(count):
        i = end(b, i)
    return i


def parts(b, i):
    (kind, count, i) = head(b, i)
    assert kind == 4
    while count != 0 and b[i] != 255:
        after = end(b, i)
        yield b[i:after]
        i = after
        if count is not None:
            count -= 1


def digest(data):
    return blake2b(data, digest_size=32).hexdigest()


def inclusion(folder, ids):
    found = {}
    for f in sorted(folder.glob('*.chunk')):
        b = f.read_bytes()
        i = 0
        while i < len(b):
            if len(found) == len(ids):
                return found
            (era, block) = parts(b, i)
            assert era == bytes([7])
            (header, bodies, _, _, invalid) = parts(block, 0)
            (body, _) = parts(header, 0)
            (height, slot, *_) = parts(body, 0)
            for (index, tx) in enumerate(parts(bodies, 0)):
                txid = digest(tx)
                if txid in ids:
                    assert index not in [head(x, 0)[1] for x in parts(invalid, 0)]
                    found[txid] = dict(height=head(height, 0)[1], slot=head(slot, 0)[1], hash=digest(header), txIndex=index)
            i = end(b, i)
    assert set(ids) == set(found)
    return found
