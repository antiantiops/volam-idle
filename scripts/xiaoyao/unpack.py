import base64
import ctypes as ct
import json
import struct
from collections import Counter
from pathlib import Path

ucl = ct.CDLL('libucl.so.1').ucl_nrv2b_decompress_safe_8
ucl.argtypes = [ct.c_char_p, ct.c_uint, ct.c_void_p, ct.POINTER(ct.c_uint), ct.c_void_p]
ucl.restype = ct.c_int


def check(ok, message):
    if not ok:
        raise ValueError(message)


def inflate(data, size):
    check(0 < len(data) <= 0xffffffff and 0 < size <= 0x7fffffff, 'invalid UCL sizes')
    buf = ct.create_string_buffer(size)
    n = ct.c_uint(size)
    status = ucl(data, len(data), buf, ct.byref(n), None)
    check(status == 0 and n.value == size, f'UCL status={status}, size={n.value}/{size}')
    return buf.raw


def sprite(data, size):
    check(len(data) >= 32 and data.startswith(b'SPR'), 'bad SPR header')
    frames, colors = struct.unpack_from('<HH', data, 12)
    table = 32 + colors * 3
    pos = table + frames * 8
    check(frames and colors <= 256 and pos <= min(len(data), size), 'bad SPR table')
    out = bytearray(data[:pos])
    start = pos
    for i in range(frames):
        entry = table + i * 8
        packed, raw = struct.unpack_from('<ii', data, entry)
        check(0 <= packed <= len(data) - pos and abs(raw) <= size - len(out), f'frame {i} bounds: {packed}, {raw}, {size-len(out)} left')
        block = data[pos:pos + packed]
        pos += packed
        if raw > 0:
            block = inflate(block, raw)
        check(len(block) == abs(raw), f'frame {i} length')
        struct.pack_into('<II', out, entry, len(out) - start, len(block))
        out.extend(block)
    check(pos == len(data), 'trailing SPR bytes')
    return out


def convert(key, pack, size, codec, payload):
    path = bytes.fromhex(key)
    check(path and path.hex() == key.lower(), 'bad path hex')
    name = path.replace(b'\\', b'/').split(b'/')[-1]
    if name.lower().endswith(b'.wav'):
        suffix, magic = '.wav', b'RIFF'
    else:
        check(name.lower().endswith(b'.spr'), 'unknown suffix')
        suffix, magic = '.spr', b'SPR'
    if not pack:
        check(suffix == '.wav', 'missing sprite pack')
        data = (Path('cl/sound/skill') / name.decode('ascii')).read_bytes()
        source = 'local'
    else:
        check(type(size) is int and 0 < size <= 0x7fffffff, 'bad raw size')
        data = base64.b64decode(payload, validate=True)
        if codec == 1:
            data = inflate(data, size)
        elif codec == 17:
            data = sprite(data, size)
        else:
            check(codec == 0, f'unknown codec {codec}')
        source = f'codec {codec}'
    check(not size or len(data) == size, f'length {len(data)}/{size}')
    check(data.startswith(magic), f'expected {magic!r}')
    target = Path('fx') / (key + suffix)
    if target.exists():
        check(target.read_bytes() == data, 'output conflict')
    else:
        with target.open('xb') as output:
            output.write(data)
    return source, suffix


Path('fx').mkdir(exist_ok=True)
counts = Counter()
files = set()
errors = 0
with open('fx.jsonl') as rows:
    for line, row in enumerate(rows, 1):
        try:
            fields = json.loads(row)
            counts[convert(*fields)] += 1
            files.add(fields[0])
        except (ValueError, OSError, TypeError, struct.error) as exc:
            errors += 1
            if errors <= 8:
                print(f'line {line}: {exc}')
print(dict(counts), 'files:', len(files), 'errors:', errors)
raise SystemExit(int(bool(errors)))
