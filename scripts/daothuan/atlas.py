import argparse
import json
from pathlib import Path

from PIL import Image
from spr import decode


def pack(source, target):
    meta, images = decode(source.read_bytes())
    rects = [None] * len(images)
    rows = []
    width = height = 0
    # Tallest first: every later frame fits the height of any existing shelf.
    for i in sorted(range(len(images)), key=lambda i: -images[i].height):
        w, h = images[i].size
        for row in rows:
            if row[0] + w <= 2048:
                break
        else:
            if w > 2048 or height + h > 4096:
                raise ValueError(f'{source}: atlas exceeds 2048x4096 at frame {i}')
            row = [0, height]
            rows.append(row)
            height += h
        x, y = row
        frame = meta['frames'][i]
        rects[i] = dict(x=x, y=y, w=w, h=h, ox=frame['offsetX'], oy=frame['offsetY'])
        row[0] += w
        width = max(width, row[0])

    atlas = Image.new('RGBA', (width, height))
    for image, rect in zip(images, rects):
        atlas.paste(image, (rect['x'], rect['y']))
    atlas.save(target, compress_level=3)
    return dict(png=target.name, centerX=meta['centerX'], centerY=meta['centerY'],
                directions=meta['directions'], frameCount=meta['frameCount'], rects=rects)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('CLIENT', type=Path)
    parser.add_argument('OUTPUT', type=Path)
    args = parser.parse_args()
    sources = sorted(args.CLIENT.rglob('*.spr'))
    if not sources:
        parser.error(f'no .spr files under {args.CLIENT}')
    targets = {}
    for source in sources:
        target = args.OUTPUT / (source.stem + '.png')
        key = target.name.casefold()
        if key in targets:
            parser.error(f'PNG collision: {targets[key][0]} and {source}')
        targets[key] = source, target

    args.OUTPUT.mkdir(parents=True, exist_ok=True)
    manifest = {source.relative_to(args.CLIENT).as_posix(): pack(source, target)
                for source, target in targets.values()}
    (args.OUTPUT / 'manifest.json').write_text(
        json.dumps(manifest, separators=(',', ':')), encoding='utf-8')


if __name__ == '__main__':
    main()
