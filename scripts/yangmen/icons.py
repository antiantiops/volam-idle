import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent / '../daothuan'))
from spr import decode
from PIL import Image

ids = b'1766 1767 1768 1769 1770 1771 1772 1773 1774 1775 1776 1777 1778 1779 1780 1781 1782 1783 1784 1787'.split()
root = Path(sys.argv[1])
sources = {}
for path in (root / 'cl/spr/Ui').glob('*/yangmen/*.spr'):
    sources.setdefault(path.name.encode('latin1'), []).append(path)

icons = {}
for row in (root / 'cl/settings/skills.txt').read_bytes().splitlines():
    fields = row.split(b'\t')
    if len(fields) < 6 or fields[2] not in ids:
        continue
    key = fields[2].decode('ascii')
    name = fields[5].replace(b'\\', b'/').split(b'/')[-1]
    matches = sources.get(name, [])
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
    images[out / f'ym-{key}.png'] = image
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
