#!/usr/bin/env python3
"""Run: python3 scripts/daothuan/check.py manifest.json"""
import json
import struct
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

from PIL import Image
from spr import decode, export


def check_spr():
    header = struct.pack('<4s8H12x', b'SPR\0', 12, 4, 6, 3, 8, 2, 8, 90)
    palette = bytes([10, 20, 30, 40, 50, 60])
    runs = bytes([1, 0, 1, 128, 0, 1, 255, 1])
    frames = [struct.pack('<4H', 3, 1, x, 2) + runs for x in range(1, 9)]
    size = len(frames[0])
    table = b''.join(struct.pack('<II', i * size, size) for i in range(8))
    data = header + palette + table + b''.join(frames)
    meta, images = decode(data)
    assert meta == dict(width=12, height=4, centerX=6, centerY=3, directions=8,
                        framesPerDir=1, interval=90, colors=2, frameCount=8,
                        canvas=dict(width=12, height=4, shiftX=0, shiftY=0, aligned=False),
                        frames=[dict(width=3, height=1, offsetX=i+1, offsetY=2,
                                     file=f'{i:04d}.png') for i in range(8)])
    pixels = bytes([0, 0, 0, 0, 10, 20, 30, 128, 40, 50, 60, 255])
    assert len(images) == 8
    for image in images:
        assert image.mode == 'RGBA' and image.size == (3, 1) and image.tobytes() == pixels
    with TemporaryDirectory() as tmp:
        source, target = Path(tmp) / 'test.spr', Path(tmp) / 'aligned'
        source.write_bytes(data)
        export(source, target, True)
        meta['canvas']['aligned'] = True
        assert json.loads((target / 'meta.json').read_bytes()) == meta
        for frame in meta['frames']:
            with Image.open(target / frame['file']) as image:
                expected = bytearray(12 * 4 * 4)
                start = (2 * 12 + frame['offsetX']) * 4
                expected[start:start + len(pixels)] = pixels
                assert image.mode == 'RGBA' and image.size == (12, 4)
                assert image.tobytes() == expected, frame
    for bad in (data[:31], data[:-1], data[:-1] + b'\x02'):
        try:
            decode(bad)
        except ValueError:
            continue
        raise AssertionError('accepted malformed SPR')


def check_manifest(path):
    entries = json.loads(path.read_bytes())['entries']
    ids = {*range(211, 221), 246, 247}
    assert len(entries) == 24
    assert {(e['gender'], e['resId']) for e in entries} == {
        (gender, res) for gender in ('male', 'female') for res in ids}
    weapons = set()
    for entry in entries:
        actions = entry['actions']
        assert set(actions) == {'stand', 'walk', 'run', 'ride_run', 'ride_stand', 'attack'}
        for name, action in actions.items():
            context = entry['gender'], entry['resId'], name
            for hand, marker in [('leftHand', 'LW'), ('rightHand', 'RW')]:
                weapon = action[hand]
                assert weapon.lower().endswith('.spr') and marker in Path(weapon).stem.upper(), (context, hand, weapon)
                weapons.add(weapon)
            orders = action['zOrder']
            assert isinstance(orders, list) and len(orders) == 8, context
            for order in orders:
                assert isinstance(order, list) and {5, 8, 9}.issubset(order), (context, order)
            overrides = action['frameOverrides']
            assert isinstance(overrides, dict) and all(k.isdecimal() for k in overrides), context
    assert len(weapons) == 168, len(weapons)


if __name__ == '__main__':
    if not __debug__ or len(sys.argv) != 2:
        sys.exit(__doc__)
    check_spr()
    check_manifest(Path(sys.argv[1]))
    print('OK: SPR and manifest')
