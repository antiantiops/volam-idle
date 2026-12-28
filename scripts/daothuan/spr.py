#!/usr/bin/env python3
"""Export SPR sprites as straight-alpha RGBA PNGs and JSON metadata."""

import argparse
import json
import struct
from pathlib import Path

from PIL import Image

# ponytail: decode holds all raw frames; stream frames for larger assets.
MAX_PIXELS = 64 * 1024 * 1024


def _pixels(payload, size, palette):
    rgba = bytearray(size * 4)
    pos = pixel = 0
    while pos < len(payload):
        if pos + 2 > len(payload):
            raise ValueError('truncated run header')
        count, alpha = payload[pos:pos + 2]
        pos += 2
        if not count or pixel + count > size:
            raise ValueError('invalid run length')
        if alpha:
            if pos + count > len(payload):
                raise ValueError('truncated palette indices')
            for i, index in enumerate(payload[pos:pos + count], pixel):
                if index >= len(palette):
                    raise ValueError(f'invalid palette index {index}')
                rgba[4*i:4*i + 3] = palette[index]
                rgba[4*i + 3] = alpha
            pos += count
        pixel += count
    if pixel != size:
        raise ValueError(f'expected {size} pixels, got {pixel}')
    return bytes(rgba)


def decode(data: bytes):
    """Return original metadata and unpadded RGBA frames in table order."""
    if len(data) < 32 or data[:4] != b'SPR\0':
        raise ValueError('invalid SPR header')
    width, height, cx, cy, count, colors, dirs, interval = struct.unpack_from('<8H', data, 4)
    if not width or not height or not count or not dirs or count % dirs or not 1 <= colors <= 256:
        raise ValueError('invalid dimensions, frame, direction or color count')
    table = 32 + 3 * colors
    base = table + 8 * count
    if base > len(data):
        raise ValueError('truncated palette or frame table')
    palette = [data[i:i + 3] for i in range(32, table, 3)]
    view = memoryview(data)
    frames, images = [], []
    right, bottom = width, height
    total = 0
    for i in range(count):
        offset, length = struct.unpack_from('<II', data, table + 8 * i)
        start = base + offset
        end = start + length
        if length < 8 or end > len(data):
            raise ValueError(f'frame {i}: invalid offset or length')
        w, h, x, y = struct.unpack_from('<4H', data, start)
        total += w * h
        if not w or not h or total > MAX_PIXELS:
            raise ValueError(f'frame {i}: empty frame or decoded pixel limit exceeded')
        try:
            pixels = _pixels(view[start + 8:end], w * h, palette)
        except ValueError as exc:
            raise ValueError(f'frame {i}: {exc}') from exc
        images.append(Image.frombytes('RGBA', (w, h), pixels))
        frames.append(dict(width=w, height=h, offsetX=x, offsetY=y, file=f'{i:04d}.png'))
        right, bottom = max(right, x + w), max(bottom, y + h)

    # Unsigned offsets and declared rectangle anchored at (0, 0) keep origin fixed.
    canvas = dict(width=right, height=bottom, shiftX=0, shiftY=0, aligned=False)
    meta = dict(width=width, height=height, centerX=cx, centerY=cy, directions=dirs,
                framesPerDir=count // dirs, interval=interval, colors=colors,
                frameCount=count, frames=frames, canvas=canvas)
    return meta, images


def export(source, target, align):
    meta, images = decode(source.read_bytes())
    canvas = meta['canvas']
    canvas['aligned'] = align
    size = canvas['width'], canvas['height']
    if align and size[0] * size[1] > MAX_PIXELS:
        raise ValueError('aligned canvas pixel limit exceeded')
    target.mkdir(parents=True, exist_ok=True)
    for frame, image in zip(meta['frames'], images):
        if align:
            padded = Image.new('RGBA', size)
            padded.paste(image, (frame['offsetX'], frame['offsetY']))
            image = padded
        image.save(target / frame['file'])
    (target / 'meta.json').write_text(json.dumps(meta, indent=2) + '\n', encoding='utf-8')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input', type=Path, help='SPR file or directory to search recursively')
    parser.add_argument('output', type=Path, help='output directory')
    parser.add_argument('--align-canvas', action='store_true', help='pad frames to common transparent canvas')
    args = parser.parse_args()
    root = args.input
    if root.is_file():
        jobs = [(root, args.output / root.stem)]
    elif root.is_dir():
        jobs = [(p, args.output / p.parent.relative_to(root) / p.stem)
                for p in sorted(root.rglob('*')) if p.suffix.lower() == '.spr' and p.is_file()]
    else:
        parser.error(f'not a file or directory: {root}')
    if not jobs:
        parser.error(f'no SPR files in {root}')
    if len({target for _, target in jobs}) != len(jobs):
        parser.error('multiple SPR files map to same output directory')
    for source, target in jobs:
        try:
            export(source, target, args.align_canvas)
        except (OSError, ValueError) as exc:
            parser.exit(1, f'{source}: {exc}\n')


if __name__ == '__main__':
    main()
