"""Run from repo root: python scripts/daothuan/grips.py [jxchar.json]."""
import json
import sys
from functools import cache
from pathlib import Path
from tempfile import NamedTemporaryFile

from PIL import Image, ImageChops, ImageFilter

import spr


ACTIONS = {0: 7, 1: 7, 17: 24, 18: 24, 25: 24, 26: 24, 49: 47, 51: 48}


def masks(root, manifest, prefix, name, target):
    if target:
        info, images = spr.decode((root / (prefix + name + '.spr')).read_bytes())
        for rect, image in zip(info['frames'], images, strict=True):
            mask = Image.new('L', (320, 320))
            mask.paste(image.getchannel('A'), (rect['offsetX'], rect['offsetY']))
            yield mask
    else:
        entry = manifest[name]
        with Image.open(root / name) as sheet:
            alpha = sheet.convert('RGBA').getchannel('A')
        for rect in entry['rects']:
            x, y = rect['x'], rect['y']
            mask = Image.new('L', (320, 320))
            mask.paste(alpha.crop((x, y, x + rect['w'], y + rect['h'])),
                       (rect['ox'], rect['oy']))
            yield mask


def grip(hand, weapon, target):
    box = weapon.getbbox()
    if not box:
        return None
    if hand is not None and hand.getbbox():
        overlap = ImageChops.darker(hand, weapon).getbbox()
        if not overlap:
            overlap = ImageChops.darker(hand.filter(ImageFilter.MaxFilter(7)), weapon).getbbox()
        box = overlap or box
    left, top, right, bottom = box
    x, y = (left + right) / 2, (top + bottom) / 2
    if target:
        return x - 120, y - 151.5
    return (x - 160) * .75, (y - 202) * .75


def main(path):
    meta = json.loads(path.read_text(encoding='utf-8'))
    root = path.parent
    entries = json.loads((root / 'daothuan/manifest.json').read_text(encoding='utf-8'))
    manifest = {'daothuan/' + entry['png']: entry for entry in entries.values()}

    @cache
    def positions(hand, weapon, target):
        def frames(name):
            return masks(root, manifest, meta['prefix'], name, target)

        hands = frames(hand) if hand else iter(())
        return [grip(next(hands, None), mask, target) for mask in frames(weapon)]

    def file(part, item, action):
        index = rows[part][str(item)][action]
        return meta['files'][index - 1] if index else None

    single = len(sys.argv) > 2 and sys.argv[2] == '--single'
    targets = {49: 44, 51: 43} if single else ACTIONS
    grips = {}
    for sex, data in meta['sex'].items():
        rows = data['rows']
        grips[sex] = {}
        for weapon in meta['nativeWeapons']:
            actions = grips[sex][str(weapon)] = {}
            for ai, target in targets.items():
                n = file('body', 19, target)[3]
                assert n > 0
                delta = actions[str(ai)] = [0] * (8 * n * 4)
                for offset, side in ((0, 'l'), (2, 'r')):
                    source_weapon = file(side + 'weapon', weapon, ai)
                    target_weapon = file(side + 'weapon', 5 if single else 14, target)
                    if not source_weapon or not target_weapon:
                        continue
                    source_hand = file(side + 'hand', 19, ai)
                    target_hand = file(side + 'hand', 19, target)
                    src = positions(source_hand and source_hand[0], source_weapon[0], False)
                    dst = positions(target_hand and target_hand[0], target_weapon[0], True)
                    per = source_weapon[3]
                    assert per > 0 and len(src) == 8 * per and len(dst) == 8 * n
                    for d in range(8):
                        for k in range(n):
                            i = d * n + k
                            a, b = src[d * per + k * per // n], dst[i]
                            if a is not None and b is not None:
                                j = 4 * i + offset
                                delta[j:j + 2] = round(b[0] - a[0]), round(b[1] - a[1])
                assert len(delta) == 8 * n * 4
    meta['singleGrips' if single else 'grips'] = grips
    with NamedTemporaryFile('w', encoding='utf-8', dir=root, delete=False) as tmp:
        json.dump(meta, tmp, ensure_ascii=False, separators=(',', ':'))
    output = Path(tmp.name)
    output.chmod(path.stat().st_mode & 0o777)
    output.replace(path)


if __name__ == '__main__':
    main(Path(sys.argv[1] if len(sys.argv) > 1 else 'assets/web/jxchar/jxchar.json'))
