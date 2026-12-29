import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent / '../daothuan'))
from spr import decode
from PIL import Image

ids = b'1737 1749 1738 1750 1740 1751 1757 1765 1739 1753 1741 1748 1752 1743 1744 1754 1755 1747 1758 1759 1761 1762'.split()
root = Path(sys.argv[1])
sources = {}
for path in (root / 'cl/spr/kiemthe/fightskill/icon/mingjiao').iterdir():
    sources.setdefault(path.name.encode('latin1').lower(), []).append(path)

icons = {}
for row in (root / 'cl/settings/skills.txt').read_bytes().splitlines():
    fields = row.split(b'\t')
    if len(fields) < 6 or fields[2] not in ids:
        continue
    key = fields[2].decode('ascii')
    name = fields[5].replace(b'\\', b'/').split(b'/')[-1]
    matches = sources.get(name.lower(), [])
    if len(matches) != 1 or key in icons:
        raise ValueError((key, name, matches))
    icons[key] = matches[0]
if len(icons) != len(ids):
    raise ValueError(('missing IDs', [i for i in ids if i.decode() not in icons]))

out = root / 'icons'
images = {}
for key, path in icons.items():
    meta, frames = decode(path.read_bytes())
    image = frames[0]
    alpha = image.getchannel('A').getextrema()
    if not alpha[1]:
        raise ValueError(f'{key}: empty alpha')
    images[out / f'mj-{key}.png'] = image
    print(key, image.size, 'alpha', alpha, 'frames', meta['frameCount'])

out.mkdir(exist_ok=True)
index = out / 'index.json'
for dest in [*images, index]:
    if dest.exists():
        raise FileExistsError(dest)
for dest, image in images.items():
    with dest.open('xb') as stream:
        image.save(stream, 'PNG')
    with Image.open(dest) as png:
        assert png.mode == 'RGBA' and png.size == image.size and png.tobytes() == image.tobytes(), dest
with index.open('x', encoding='utf-8') as stream:
    json.dump({k: p.name for k, p in icons.items()}, stream, ensure_ascii=False, indent=2, sort_keys=True)
