import argparse
import json
from pathlib import Path

from atlas import pack

ACTIONS = {0: 'ST01', 1: 'ST01', 17: 'WK05', 18: 'WK05', 25: 'RN05',
           26: 'RN06', 49: 'AT08', 51: 'AT08'}
PARTS = {'body': 'BD', 'lhand': 'LH', 'rhand': 'RH', 'head': 'HD'}


def main(meta_path, manifest_path, raw, output):
    with meta_path.open(encoding='utf-8') as source:
        meta = json.load(source)
    with manifest_path.open(encoding='utf-8') as source:
        manifest = json.load(source)
    if sorted(meta['nativeWeapons']) != [*range(211, 221), 246, 247]:
        raise ValueError('Unexpected nativeWeapons')
    files = meta['files']
    indices = {entry[0]: i for i, entry in enumerate(files, 1)}
    original_count = len(files)
    meta['vuHon'] = {}
    atlas_dir = output / 'daothuan'
    targets = (output / 'jxchar.json', atlas_dir / 'manifest.json')
    inputs = {meta_path.resolve(), manifest_path.resolve()}
    if any(path.resolve() in inputs for path in targets):
        raise ValueError('OUTPUT would overwrite input JSON')
    atlas_dir.mkdir(parents=True, exist_ok=True)

    for sex, prefix, folder in [('m', 'MA', 'man'), ('f', 'FM', 'woman')]:
        for code in ('BD', 'LH', 'RH'):
            for action in dict.fromkeys(ACTIONS.values()):
                base = indices[f'daothuan/{prefix}_{code}_160_{action}.png']
                expected = files[base - 1][1]
                for variant in range(161, 165):
                    stem = f'{prefix}_{code}_{variant}_{action}'
                    key = f'spr/npcres/{folder}/{stem}.spr'
                    name = f'daothuan/{stem}.png'
                    if key in manifest or name in indices:
                        raise ValueError(f'Duplicate asset: {stem}')
                    entry = pack(raw / f'{stem}.spr', output / name)
                    count = entry['frameCount']
                    if (entry['directions'] != 8 or count != expected or count <= 0
                            or count % 8 or len(entry['rects']) != count):
                        raise ValueError(f'{stem}: expected {expected} frames in 8 directions, '
                                         f"got {count} in {entry['directions']}")
                    manifest[key] = entry
                    files.append([name, count, 8, count // 8, 160, 202, 0.75])
                    indices[name] = len(files)

        rows = meta['sex'][sex]['rows']
        outfits = meta['vuHon'][sex] = {}
        for row in meta['nativeWeapons']:
            variant = 160 + (row - 211) // 2 if 211 <= row <= 220 else 160
            actions = outfits[str(row)] = {}
            for ai, action in ACTIONS.items():
                parts = actions[str(ai)] = {}
                for part, code in PARTS.items():
                    number = 160 if code == 'HD' else variant
                    parts[part] = indices[f'daothuan/{prefix}_{code}_{number}_{action}.png']
                for part in ('lweapon', 'rweapon'):
                    index = rows[part][str(row)][ai]
                    if type(index) is not int or not 1 <= index <= original_count:
                        raise ValueError(f'Invalid {sex}/{part}/{row}/{ai}: {index!r}')
                    parts[part] = index

    assert len(files) == original_count + 120
    for path, data in zip(targets, (meta, manifest)):
        path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    for arg in ('META', 'MANIFEST', 'RAW', 'OUTPUT'):
        parser.add_argument(arg, type=Path)
    args = parser.parse_args()
    main(args.META, args.MANIFEST, args.RAW, args.OUTPUT)
