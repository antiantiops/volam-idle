import json
import sys
from pathlib import Path

WEAPONS = (*range(211, 221), 246, 247)
PARTS = {
    'body': '躯体', 'head': '头部', 'hair': '发型', 'shoulder': '肩膀',
    'lhand': '左手', 'rhand': '右手', 'lweapon': '左手武器', 'rweapon': '右手武器',
}


def main(live, npcres):
    data = json.loads(Path(live).read_text(encoding='utf-8'))
    for sex, prefix, folder in [('m', '男主角', 'man'), ('f', '女主角', 'woman')]:
        char = data['sex'][sex]
        actions = sorted({ai for mode in ('walk', 'ride') for weapon in WEAPONS
                          for ai in char['assoc'][mode][weapon - 1] if ai >= 0})
        for part, label in PARTS.items():
            weapon_part = part in ('lweapon', 'rweapon')
            ids = WEAPONS if weapon_part else sorted(map(int, char['rows'][part]))
            with (Path(npcres) / f'{prefix}{label}.txt').open(
                    encoding='gbk', errors='surrogateescape') as table:
                rows = [line.rstrip('\r\n').split('\t') for line in table]
            for row_id in ids:
                if not 0 < row_id < len(rows):
                    continue
                row = rows[row_id]
                for ai in actions:
                    if (not weapon_part and ai >= 65) or ai + 1 >= len(row):
                        break
                    name = row[ai + 1].strip().replace('\\', '/').rsplit('/', 1)[-1]
                    if name.lower().endswith('.spr'):
                        print(sex, part, row_id, ai, f'spr/npcres/{folder}/{name}', sep='\t')


if __name__ == '__main__':
    main(*sys.argv[1:])
