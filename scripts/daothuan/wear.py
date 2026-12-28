import argparse
import json
from functools import lru_cache
from pathlib import Path

from PIL import Image

from cloth import dress
from spr import decode


ACTIONS = [('ST01', 5, (0, 1)), ('WK05', 22, (17, 18)),
           ('RN05', 22, (25,)), ('RN06', 22, (26,)), ('AT08', 47, (49, 51))]


def load(path):
    info, images = decode(path.read_bytes())
    if not images or info['directions'] * info['framesPerDir'] != len(images):
        raise ValueError(f'{path}: invalid direction layout')
    return info, images


@lru_cache(maxsize=20)
def native(path):
    info, images = load(path)
    if info['directions'] != 8:
        raise ValueError(f'{path}: expected 8 directions')
    return info, images


def render(target, source, part):
    info, images = native(target)
    if source is None:
        for image, frame in zip(images, info['frames'], strict=True):
            yield image, frame['offsetX'], frame['offsetY']
        return
    src, originals = load(source)
    lf = '_LF_' in source.stem
    crops = []
    for image in originals:
        alpha = image.getchannel('A')
        box = (alpha.point(lambda a: 255 if a >= 90 else 0) if lf else alpha).getbbox()
        if lf and box:
            x, y, right, bottom = box
            box = x, y + int((bottom - y) * .18), right, bottom
        crops.append(image.crop(box) if box else None)
    fallback = next(filter(None, crops), None)
    if fallback is None:
        raise ValueError(f'{source}: no visible frames')
    per, sp = info['framesPerDir'], src['framesPerDir']
    for i, image in enumerate(images):
        frame = info['frames'][i]
        ox, oy = frame['offsetX'], frame['offsetY']
        box = image.getchannel('A').getbbox()
        if not box:
            yield Image.new('RGBA', (1, 1)), ox, oy
            continue
        direction, phase = divmod(i, per)
        start = (direction % src['directions']) * sp
        cloth = crops[start + phase * sp // per]
        if cloth is None:
            cloth = next(filter(None, crops[start:start + sp]), fallback)
        ox += box[0]
        oy += box[1]
        crop = image.crop(box)
        if part == 'head':
            yield cloth, ox + (crop.width - cloth.width) // 2, oy + (crop.height - cloth.height) // 2
        else:
            yield dress(crop, cloth, part), ox, oy


def pack(path, frames):
    rects = []
    width = y = 0
    for i in range(0, len(frames), 16):
        x = height = 0
        for image, ox, oy in frames[i:i + 16]:
            w, h = image.size
            rects.append(dict(x=x, y=y, w=w, h=h, ox=ox, oy=oy))
            x += w
            height = max(height, h)
        width = max(width, x)
        y += height
    atlas = Image.new('RGBA', (width, y))
    for (image, _, _), rect in zip(frames, rects):
        atlas.paste(image, (rect['x'], rect['y']))
    atlas.save(path)
    return rects


def main(meta_path, raw, out):
    meta = json.loads(meta_path.read_text(encoding='utf-8'))
    files = meta['files']
    original_count = len(files)
    meta.pop('wearRects', None)
    meta['vuHonWear'] = {}
    raw, out = raw.resolve(), out.resolve()

    def output(path):
        dest = out / path
        if (dest.resolve() != dest or not dest.resolve().is_relative_to(out)
                or dest.is_relative_to(raw) or dest == meta_path.resolve()
                or (dest.exists() and dest.stat().st_nlink > 1)):
            raise ValueError(f'Unsafe output: {dest}')
        return dest

    def sprite(name):
        path = raw / f'{name}.spr'
        if path.resolve().parent != raw:
            raise ValueError(f'Unsafe sprite: {name}')
        return path

    def ordinary(index):
        if type(index) is not int or not 1 <= index <= original_count:
            raise ValueError(f'Invalid file index: {index!r}')
        name = files[index - 1][0]
        if not name or '\\' in name or Path(name).is_absolute() or '..' in Path(name).parts:
            raise ValueError(f'Unsafe filename: {name!r}')
        return Path(name).name.upper()

    def token(name):
        return next((int(t) for t in reversed(name.split('_')) if t.isascii() and t.isdecimal()), None)

    manifest = output('jxchar.json')
    output('wear').mkdir(parents=True, exist_ok=True)
    st04 = meta['acts'].index('MeleeWStand')
    for sex, prefix in [('m', 'MA'), ('f', 'FM')]:
        rows = meta['sex'][sex]['rows']
        wear = meta['vuHonWear'][sex] = {}
        variants = {}
        for ident, row in rows['body'].items():
            name = ordinary(row[st04])
            number = token(name)
            if '_LF_' in name:
                variants[ident] = 206
            elif prefix == 'MA':
                variants[ident] = 206 if number in (2, 3, 4, 5, 6, 9, 17, 21) else 162
            else:
                variants[ident] = 195 if number in (1, 3, 4, 5, 6, 21) else 199
        for part, code in [('body', 'BD'), ('head', 'HD'), ('lhand', 'LH'), ('rhand', 'RH')]:
            entries = wear[part] = {}
            seen = {}
            for ident, row in rows[part].items():
                if not ident.isascii() or not ident.isdecimal():
                    raise ValueError(f'Invalid ID: {ident!r}')
                actions = entries[ident] = {}
                for suffix, idx, ais in ACTIONS:
                    index = row[idx] if idx < len(row) else None
                    if not index and part in ('lhand', 'rhand'):
                        index = rows['body'][ident][idx]
                    # Ceremonial attack rows borrow outfit 019; use their own fabric instead.
                    if part != "head" and suffix == "AT08" and "_LF_" in ordinary(rows["body"][ident][st04]):
                        index = rows["body"][ident][st04]
                    name = ordinary(index)
                    source = sprite(name)
                    variant = 160 if part == 'head' else variants[ident]
                    number = token(name)
                    if '_LF_' not in name and (number in range(160, 165) or number in range(195, 210)):
                        if sprite(f'{prefix}_{code}_{number}_{suffix}').is_file():
                            variant, source = number, None
                    key = source, suffix, variant
                    if key not in seen:
                        target = sprite(f'{prefix}_{code}_{variant}_{suffix}')
                        path = f'wear/{sex}_{part}_{ident}_{suffix}.png'
                        atlas = output(path)
                        sidecar = output(Path(path).with_suffix('.json'))
                        frames = list(render(target, source, part))
                        count = len(frames)
                        rects = pack(atlas, frames)
                        assert len(rects) == count and count % 8 == 0
                        sidecar.write_text(json.dumps(rects, separators=(',', ':')), encoding='utf-8')
                        files.append([path, count, 8, count // 8, 160, 202, .75])
                        seen[key] = len(files)
                    for ai in ais:
                        actions[str(ai)] = seen[key]
    manifest.write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    for name in ('META', 'RAW', 'OUT'):
        parser.add_argument(name, type=Path)
    args = parser.parse_args()
    main(args.META, args.RAW, args.OUT)
