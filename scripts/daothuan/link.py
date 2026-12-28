import json
import sys
from pathlib import Path

from paths import WEAPONS

ACTIONS = {0, 1, 17, 18, 25, 26, 49, 51}
WEAPON_ACTIONS = ACTIONS | {65, 67, 74}


def main(tsv):
    target = Path('assets/web/jxchar/jxchar.json')
    meta = json.loads(target.read_text(encoding='utf-8'))
    manifest = json.loads((target.parent / 'daothuan/manifest.json').read_text(encoding='utf-8'))
    files = meta['files']
    indices = {entry[0]: i for i, entry in enumerate(files, 1)}
    weapon_pngs = set()
    mapped = {}

    for sex in ('m', 'f'):
        for part in ('lweapon', 'rweapon'):
            rows = meta['sex'][sex]['rows'][part]
            for weapon in WEAPONS:
                row = rows.get(str(weapon), [])
                for action, fi in enumerate(row):
                    if fi and '_v4_' in files[fi-1][0]:
                        row[action] = 0

    with Path(tsv).open(encoding='utf-8') as source:
        for line in source:
            sex, part, row_id, action, path = line.rstrip('\r\n').split('\t')
            if path not in manifest:
                continue
            weapon = part in ('lweapon', 'rweapon')
            if not weapon and part not in ('body', 'head', 'lhand', 'rhand'):
                continue
            ai = int(action)
            if ai not in (WEAPON_ACTIONS if weapon else ACTIONS):
                continue
            row_id = int(row_id)
            if weapon and row_id not in WEAPONS:
                continue
            item = manifest[path]
            png, count = item['png'], item['frameCount']
            if not png.endswith('.png') or '/' in png or '\\' in png:
                raise ValueError(f'Invalid PNG basename: {png!r}')
            if type(count) is not int or count <= 0 or count % 8:
                raise ValueError(f'Invalid frameCount for {path}: {count!r}')
            name = 'daothuan/' + png
            entry = [name, count, 8, count // 8, 160, 202, 0.75]
            if name not in indices:
                files.append(entry)
                indices[name] = len(files)
            index = indices[name]
            if files[index - 1] != entry:
                raise ValueError(f'Conflicting file metadata: {name}')

            key = sex, part, row_id, ai
            if mapped.setdefault(key, index) != index:
                raise ValueError(f'Conflicting TSV mappings: {key}')
            rows = meta['sex'][sex]['rows'].setdefault(part, {})
            row = rows.setdefault(str(row_id), [0] * 75)
            if not isinstance(row, list) or len(row) != 75 or any(type(v) is not int for v in row):
                raise ValueError(f'Invalid row: {sex}/{part}/{row_id}')
            row[ai] = index
            if weapon:
                weapon_pngs.add(name)

    if len(weapon_pngs) != 168:
        raise ValueError(f'Expected 168 unique weapon PNGs, got {len(weapon_pngs)}')
    meta['nativeWeapons'] = list(WEAPONS)
    target.write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')


if __name__ == '__main__':
    main(*sys.argv[1:])
