import json
import subprocess
from pathlib import Path


def rows(side):
    path = Path(side) / 'settings/item/rangeweapon.txt'
    data = subprocess.check_output(['iconv', '-f', 'TCVN', '-t', 'UTF-8', str(path)])
    return [line.rstrip('\r').split('\t') for line in data.decode().split('\n')[41:51]]


def unique(pairs):
    result = dict(pairs)
    if len(result) != len(pairs):
        raise ValueError('duplicate JSON key')
    return result


source = rows('sv')
if len(source) != 10 or source != rows('cl'):
    raise ValueError('missing or mismatched server/client rows 41..50')
baseline, overlay = Path('baseline'), Path('overlay')
paths = ['assets/web/item/items.json', 'assets/data/do-goc.json']
docs = [json.loads((baseline / path).read_text(encoding='utf-8'), object_pairs_hook=unique)
        for path in paths]
items, details = [doc['items'] for doc in docs]
keys = {item['k'] for item in items}
icon = 'item/equip/weapon/obj-bow01.png'
for tier, r in enumerate(source, 1):
    key = f'rangeweapon:{40 + tier}'
    if key in keys or key in details or any(x['n'] == r[0] for x in items):
        raise ValueError(f'duplicate key or name: {key}, {r[0]}')
    if (len(r) < 42 or r[0] != f'Cung Dương Môn C{tier}' or r[1:4] != ['0', '1', '4']
            or r[4] != r'\spr\item\equip\weapon\obj-bow01.spr' or r[5] != '17'
            or int(r[11]) != tier or r[13:25:3] != ['28', '29', '167', '31']
            or r[14:25:3] != r[15:25:3] or any(r[25:34])
            or r[34:42:2] != ['36', '32', '33', '39'] or r[41] != '13' or any(r[42:])):
        raise ValueError(f'unexpected source layout: {key}')
    low, high, ar, durable = map(int, r[14:25:3])
    level, strength, dex, faction = map(int, r[35:42:2])
    items.append(dict(k=key, n=r[0], t=1, p=4, gr='xanh', sv=17, lv=max(1, level), s=-1,
                      f=faction, x=-1, g='weapon', id=350, ic=icon,  # RW_205
                      c=list(map(int, r[6:8])), ln='Vũ khí tầm xa'))
    details[key] = dict(cl=tier, intro=r[8], price=int(r[10]),
                        base=[['weapondamagemin_v', low], ['weapondamagemax_v', high],
                              *([['attackratingenhance_p', ar]] if ar else []),
                              ['durability_v', durable]],
                        req=[['requirelevel', level], ['requirestr', strength],
                             ['requiredex', dex], ['requiremenpai', faction]],
                        dmg=[low, high], arPct=ar, lv=max(1, level), str=strength, dex=dex)

png = Path('obj-bow01.png').read_bytes()
icon_path = 'assets/web/icon/' + icon
if not png.startswith(b'\x89PNG\r\n\x1a\n'):
    raise ValueError('invalid obj-bow01.png')
if (baseline / icon_path).exists() and (baseline / icon_path).read_bytes() != png:
    raise ValueError(f'baseline icon conflict: {icon_path}')
outputs = {path: json.dumps(doc, ensure_ascii=False, separators=(',', ':'), allow_nan=False).encode()
           for path, doc in zip(paths, docs)}
outputs[icon_path] = png
pending = {}
for path, data in outputs.items():
    target = overlay / path
    if target.resolve() != Path.cwd() / target or target.is_symlink():
        raise ValueError(f'unsafe overlay path: {target}')
    if not target.exists():
        pending[target] = data
    elif target.read_bytes() != data:
        raise FileExistsError(f'overlay conflict: {target}')
for target, data in pending.items():
    target.parent.mkdir(parents=True, exist_ok=True)
    with target.open('xb') as out:
        out.write(data)
