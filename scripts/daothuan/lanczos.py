#!/usr/bin/env python3
"""Build a new offline sprite tree: python3 lanczos.py INPUT OUTPUT"""
import argparse
import json
import shutil
from pathlib import Path, PurePosixPath

from PIL import Image


def check(ok, message):
    if not ok:
        raise ValueError(message)


def load(path):
    return json.loads(path.read_text(encoding='utf-8'))


def dump(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':'), allow_nan=False) + '\n', encoding='utf-8')


def ids(value):
    if type(value) is int:
        if value > 0:
            yield value
    elif isinstance(value, (list, dict)):
        for child in value.values() if isinstance(value, dict) else value:
            yield from ids(child)


def inside(root, rel):
    path = (root / rel).resolve(strict=True)
    check(path.is_relative_to(root), f'Path escapes {root}: {rel}')
    return path


def frame(sheet, key, label):
    x, y, w, h, ox, oy = key
    check(all(type(v) is int for v in key), f'{label}: noninteger rect {key}')
    check(0 <= x <= x+w <= sheet.width and 0 <= y <= y+h <= sheet.height, f'{label}: invalid rect {key} in {sheet.size}')
    tile = sheet.crop((x, y, x+w, y+h))
    if not tile.getchannel('A').getbbox():
        return Image.new('RGBA', (1, 1)), 120, 152, False

    left = 4 + (ox - 160) % 4
    top = 4 + (oy - 202) % 4
    pw = (left + w + 7) // 4 * 4
    ph = (top + h + 7) // 4 * 4
    padded = Image.new('RGBa', (pw, ph))
    padded.paste(tile.convert('RGBa'), (left, top))
    size = (pw // 4 * 3, ph // 4 * 3)
    scaled = padded.resize(size, Image.Resampling.LANCZOS).convert('RGBA')
    box = scaled.getchannel('A').getbbox()
    check(box is not None, f'{label}: lost all alpha after resize')
    nx = 120 + (ox - left - 160) // 4 * 3 + box[0]
    ny = 152 + (oy - top - 202) // 4 * 3 + box[1]
    return scaled.crop(box), nx, ny, True


def repack(path, rects, count):
    check(isinstance(rects, list) and len(rects) == count, f'{path}: expected {count} frames')
    with Image.open(path) as source:
        sheet = source.convert('RGBA')
    cache = {}
    positions = []
    x = y = row_h = width = visible = 0
    for i, rect in enumerate(rects):
        key = tuple(rect[k] for k in ('x', 'y', 'w', 'h', 'ox', 'oy'))
        if key not in cache:
            cache[key] = frame(sheet, key, f'{path} frame {i+1}')
        tile, ox, oy, nonempty = cache[key]
        if i and i % 16 == 0:
            y += row_h
            x = row_h = 0
        rect.update(x=x, y=y, w=tile.width, h=tile.height, ox=ox, oy=oy)
        positions.append((x, y, tile, nonempty))
        x += tile.width
        width = max(width, x)
        row_h = max(row_h, tile.height)
        visible += nonempty
    check(visible > 0, f'{path}: no visible frames')
    atlas = Image.new('RGBA', (width, y + row_h))
    for x, y, tile, nonempty in positions:
        atlas.paste(tile, (x, y))
    atlas.save(path, format='PNG')
    with Image.open(path) as saved:
        check(saved.size == atlas.size and saved.mode == 'RGBA', f'{path}: invalid output dimensions or mode')
        alpha = saved.getchannel('A')
        for i, (x, y, tile, nonempty) in enumerate(positions):
            right, bottom = x + tile.width, y + tile.height
            check(right <= saved.width and bottom <= saved.height, f'{path}: frame {i+1} out of bounds')
            check(bool(alpha.crop((x, y, right, bottom)).getbbox()) == nonempty, f'{path}: frame {i+1} alpha mismatch')
    return visible, len(cache)


def convert(src, dst):
    src = src.resolve(strict=True)
    check(not dst.is_symlink() and not dst.exists(), f'Output must be new: {dst}')
    dst = dst.resolve()
    roots = {'wear': (src / 'wear').resolve(strict=True), 'daothuan': inside(src, 'daothuan')}
    for root in (src, *roots.values()):
        check(root.is_dir() and not dst.is_relative_to(root), f'Invalid source/output overlap: {root}, {dst}')
    # Dereference only the top-level wear link; never copy through nested links.
    for root in roots.values():
        for item in root.rglob('*'):
            check(not item.is_symlink(), f'Nested symlink not supported: {item}')
    data = load(inside(src, 'jxchar.json'))
    meta = data
    files = meta['files']
    selected = set(ids(meta['vuHon'])) | set(ids(meta['vuHonWear']))
    base = 1
    jobs = {}
    mapped = 0
    for fid in sorted(selected):
        check(0 <= fid-base < len(files), f'Invalid file ID {fid}')
        entry = files[fid-base]
        raw = entry[0]
        rel = PurePosixPath(raw)
        if not rel.parts or rel.parts[0] not in roots or rel.suffix != '.png':
            continue
        check(raw == str(rel) and '..' not in rel.parts and '\\' not in raw, f'Invalid sprite path: {raw}')
        tree = rel.parts[0]
        check(inside(roots[tree], Path(*rel.parts[1:])).is_file(), f'Missing sprite: {raw}')
        count = entry[1]
        check(type(count) is int and count > 0 and entry[4:] == [160, 202, 0.75], f'Unexpected metadata for ID {fid}: {entry}')
        check(jobs.setdefault(rel, count) == count, f'Conflicting counts: {raw}')
        entry[4:] = [120, 152, 1]
        mapped += 1
    check(jobs, 'No matching sprite files')
    manifest = load(inside(roots['daothuan'], 'manifest.json'))
    records = {}
    for record in manifest.values():
        name = record['png']
        check(name not in records, f'Duplicate manifest png: {name}')
        records[name] = record
    dst.mkdir(parents=True, exist_ok=False)
    for name, root in roots.items():
        shutil.copytree(root, dst / name)
    total = visible = unique = 0
    changed_manifest = False
    seen = set()
    for rel, count in jobs.items():
        path = inside(dst, rel)
        wear = rel.parts[0] == 'wear'
        if wear:
            sidecar = inside(dst, rel.with_suffix('.json'))
            rects = load(sidecar)
        else:
            check(rel.name not in seen, f'Ambiguous manifest basename: {rel.name}')
            seen.add(rel.name)
            rects = records[rel.name]['rects']
            changed_manifest = True
        active, distinct = repack(path, rects, count)
        if wear:
            dump(sidecar, rects)
        total += count
        visible += active
        unique += distinct
    if changed_manifest:
        dump(inside(dst, 'daothuan/manifest.json'), manifest)
    dump(dst / 'jxchar.json', data)
    print(f'IDs={len(selected)} mapped={mapped} PNGs={len(jobs)} frames={total} visible={visible} blank={total-visible} unique_rects={unique}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('INPUT', type=Path)
    parser.add_argument('OUTPUT', type=Path)
    args = parser.parse_args()
    convert(args.INPUT, args.OUTPUT)
