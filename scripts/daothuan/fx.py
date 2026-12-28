import argparse
import hashlib
import json
import struct
from pathlib import Path

PREFIX = b'\\spr\\skill\\wuhuntang\\'


def main(root, base, out):
    root = root.resolve(strict=True)
    pack = json.loads(base.read_bytes())
    folder = root / 'spr/skill/wuhuntang'
    if folder.resolve(strict=True) != folder:
        raise ValueError(f'Unsafe sprite folder: {folder}')
    files = {}
    for path in folder.iterdir():
        if path.suffix.lower() != '.spr' or path.is_symlink() or not path.is_file():
            continue
        for codec in ('latin1', 'gbk'):
            try:
                name = path.name.encode(codec)
            except UnicodeEncodeError:
                continue
            if files.setdefault(name, path) != path:
                raise ValueError(f'Ambiguous filename: {name!r}')

    sprites = {}
    keys = {}

    def sprite(raw):
        if raw in keys:
            return keys[raw]
        name = raw[len(PREFIX):]
        if any(c in name.decode('gbk') for c in '\\/:\0'):
            raise ValueError(f'Unsafe sprite path: {raw!r}')
        data = files[name].read_bytes()
        if len(data) < 32 or not data.startswith(b'SPR'):
            raise ValueError(f'Invalid SPR: {raw!r}')
        w, h, cx, cy, n, colors, dirs, interval = struct.unpack_from('<HHhhHHHH', data, 4)
        if not w or not h or not n or colors > 256 or len(data) < 32 + colors * 3 + n * 8:
            raise ValueError(f'Invalid SPR header: {raw!r}')
        key = hashlib.sha256(data).hexdigest()[:10]
        if key in pack['spr'] or (base.parent / 'spr' / f'{key}.spr').exists():
            raise ValueError(f'Sprite key collision: {key}')
        sprites[key] = data
        keys[raw] = key
        pack['spr'][key] = {'from': raw.decode('gbk'), 'w': w, 'h': h, 'cx': cx, 'cy': cy,
                            'n': n, 'dirs': dirs, 'interval': interval, 'blend': 'alpha'}
        return key

    def rows(filename):
        path = root / 'settings' / filename
        if path.resolve(strict=True) != path:
            raise ValueError(f'Unsafe settings path: {path}')
        with path.open('rb') as source:
            for line in source:
                if PREFIX in line:
                    yield line.rstrip(b'\r\n').split(b'\t')

    pre = set()
    slots = set()
    for row in rows('skills.txt'):
        if len(row) > 6 and row[6].startswith(PREFIX):
            sid = str(int(row[2]))
            if sid in pre:
                raise ValueError(f'Duplicate skill: {sid}')
            pack['sk'][sid]['pre'] = sprite(row[6])
            pre.add(sid)

    for row in rows('missles.txt'):
        for i, col in enumerate(range(29, 51, 3)):
            if col >= len(row) or not row[col].startswith(PREFIX):
                continue
            mid, layer, index = str(int(row[0])), 'ab'[i // 4], i % 4
            target = mid, layer, index
            if target in slots:
                raise ValueError(f'Duplicate missile slot: {target}')
            n, dirs, interval = map(int, row[col + 1].split(b','))
            if min(n, dirs, interval) < 1 or n % dirs:
                raise ValueError(f'Invalid animation info: {target}')
            anim = pack['mi'][mid][layer]
            if isinstance(anim, list):
                slot = index + (len(anim) == 5)
            else:
                slot = str(index if '0' in anim else index + 1)
            anim[slot] = {'spr': sprite(row[col]), 'n': n, 'dirs': dirs, 'interval': interval}
            slots.add(target)

    counts = len(sprites), len(pre), len(slots)
    if counts != (27, 8, 22):
        raise ValueError(f'Expected 27 sprites, 8 pre, 22 missile slots; got {counts}')
    payload = json.dumps(pack, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
    out.mkdir(parents=True, exist_ok=False)
    (out / 'spr').mkdir()
    for key, data in sprites.items():
        with (out / 'spr' / f'{key}.spr').open('xb') as dest:
            dest.write(data)
    with (out / 'vocong.json').open('x', encoding='utf-8') as dest:
        dest.write(payload)
    print('27 sprites, 8 pre, 22 missile slots')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    for arg in ('ROOT', 'BASE_JSON', 'OUT'):
        parser.add_argument(arg, type=Path)
    args = parser.parse_args()
    main(args.ROOT, args.BASE_JSON, args.OUT)
