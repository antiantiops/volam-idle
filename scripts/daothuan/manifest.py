#!/usr/bin/env python3
"""Build web weapon manifests from npcres text tables."""
import argparse
import configparser
import json
import os
from pathlib import Path


ACTIONS = {
    'stand': 'NormalStand1', 'walk': 'NormalWalk', 'run': 'NormalRun',
    'attack': 'Attack1', 'ride_stand': 'NormalStand1', 'ride_run': 'NormalRun',
}


def locate(root, name, optional=False):
    raw = name.encode('gbk')
    variants = {name, os.fsdecode(raw), raw.decode('latin1'),
                raw.decode('cp1252', errors='surrogateescape')}
    matches = [root / v for v in variants if (root / v).is_file()]
    if optional and not matches:
        return None
    if len(matches) != 1:
        raise ValueError(f'{root}: expected one {name}, found {len(matches)}')
    return matches[0]


def table(path, encoding):
    with path.open(encoding=encoding, errors='surrogateescape') as stream:
        rows = [[v.strip() for v in line.split('\t')] for line in stream]
    if not rows or not rows[0][0]:
        raise ValueError(f'{path}: missing header')
    return rows


def cell(rows, number, column, label):
    if rows[0].count(column) != 1:
        raise ValueError(f'{label}: expected one column {column!r}')
    index = rows[0].index(column)
    row = rows[number - 1]
    if index >= len(row) or not row[index]:
        raise ValueError(f'{label}:{number}: missing {column}')
    return row[index]


def orders(ini, column):
    section = ini[column] if column in ini else ini['DEFAULT']
    directions, frames = [], {}
    for key in [f'dir{i}' for i in range(1, 9)] + [
            k for k in section if k.startswith('line') and k[4:].isdigit()]:
        try:
            first, *layers = map(int, section[key].split(','))
        except (KeyError, ValueError) as exc:
            raise ValueError(f'[{column}] missing or invalid {key}') from exc
        if not layers:
            raise ValueError(f'[{column}] empty order {key}')
        if key.startswith('dir'):
            if first != -1:
                raise ValueError(f'[{column}] {key}: expected -1 prefix')
            directions.append(layers)
        else:
            if first < 0 or str(first) in frames:
                raise ValueError(f'[{column}] invalid or duplicate frame {first}')
            frames[str(first)] = layers
    return directions, frames


def sprite(folder, value):
    path = value.replace('\\', '/').lstrip('/')
    if folder == 'woman' and path.lower().startswith('../man/'):
        folder, path = 'man', path[7:]
    if not path.lower().endswith('.spr') or '..' in path.split('/'):
        raise ValueError(f'invalid sprite path: {value!r}')
    prefix = f'spr/npcres/{folder}/'
    for base in (prefix, f'npcres/{folder}/', f'{folder}/'):
        if path.lower().startswith(base):
            path = path[len(base):]
            break
    if '/' in path:
        raise ValueError(f'unexpected sprite directory: {value!r}')
    return prefix + path


def preview_parts(tables, folder, column, riding, header):
    parts = {}
    for code, rows in tables.items():
        horse = code >= 12
        if horse and not riding:
            continue
        if len(rows[0]) != len(header):
            raise ValueError(f'layer {code}: incompatible column count')
        index = header.index(column)
        row_id = 1 if horse else 133 if code == 1 else 2
        for row in rows[row_id:row_id+1]:
            if index >= len(row) or not row[index]:
                continue
            if row[index].lower().endswith('.spr'):
                parts[str(code)] = sprite(folder, row[index])
            break
    return parts


def entries(root, encoding, gender, prefix, folder):
    left, right, foot, mounted = labels = ('左手武器', '右手武器', '未骑马关联表', '骑马关联表')
    tables = {label: table(locate(root, prefix + label + '.txt'), encoding)
              for label in labels}
    info_path = locate(root, prefix + '右手武器信息.txt', optional=True)
    info = table(info_path, encoding) if info_path else None
    parts = {}
    for code, label in {0: '头部', 1: '发型', 5: '躯体', 6: '左手',
                        7: '右手', 12: '马前', 13: '马中', 14: '马后'}.items():
        path = locate(root, prefix + label + '.txt', optional=True)
        if path:
            parts[code] = table(path, encoding)
    ini = configparser.ConfigParser(interpolation=None, strict=False)
    with locate(root, prefix + '贴图顺序表.txt').open(encoding=encoding) as stream:
        ini.read_file(stream)
    found = False
    for number, row in enumerate(tables[foot][1:], 2):
        name = row[0]
        if '武魂' not in name:
            continue
        found = True
        for label, rows in tables.items():
            actual = rows[number - 1][0] if len(rows) >= number else None
            if actual != name and not (gender == 'female' and label in (left, right)
                                       and name.endswith(('刀', '盾')) and actual == name[:-1]):
                raise ValueError(f'{prefix}{label}:{number}: expected {name!r}')
        actions = {}
        for action, field in ACTIONS.items():
            source = mounted if action.startswith('ride_') else foot
            column = cell(tables[source], number, field, prefix + source)
            z_order, overrides = orders(ini, column)
            timing = {}
            if info:
                count, dirs, interval = map(int, cell(info, number, column, '右手武器信息').split(','))
                if dirs != 8 or count <= 0 or count % dirs:
                    raise ValueError(f'{prefix}:{number} invalid timing {column}')
                timing = dict(frames=count, directions=dirs, interval=interval, source='右手武器信息')
            actions[action] = {
                'timing': timing,
                'column': column,
                'parts': preview_parts(parts, folder, column, source == mounted, tables[right][0]),
                'leftHand': sprite(folder, cell(tables[left], number, column, prefix + left)),
                'rightHand': sprite(folder, cell(tables[right], number, column, prefix + right)),
                'zOrder': z_order, 'frameOverrides': overrides,
            }
        yield dict(gender=gender, resId=number - 1, name=name, rowNumber=number, actions=actions)
    if not found:
        raise ValueError(f'{prefix}{foot}: no 武魂 rows')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('npcres_dir', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--encoding', default='gbk')
    args = parser.parse_args()
    try:
        result = [entry for spec in [('male', '男主角', 'man'), ('female', '女主角', 'woman')]
                  for entry in entries(args.npcres_dir, args.encoding, *spec)]
        args.output.write_text(json.dumps({'previewRows': {'headBodyArms': 2, 'hair': 133, 'horse': 1}, 'entries': result}, ensure_ascii=False, indent=2) + '\n',
                               encoding='utf-8')
    except (OSError, ValueError, LookupError, configparser.Error) as exc:
        parser.error(str(exc))


if __name__ == '__main__':
    main()
