"""Recolor native motion frames without changing their silhouettes."""

from functools import lru_cache

from PIL import Image, ImageChops


_SHADE = [min(255, 180 + i * 75 // 160) for i in range(256)]
_GLINT = [max(0, i - 220) * 2 for i in range(256)]


def _spans(alpha):
    width, height = alpha.size
    data = alpha.tobytes()
    rows = []
    for y in range(height):
        row = data[y * width:(y + 1) * width]
        end = len(row.rstrip(b'\0'))
        if end:
            rows.append((y, width - len(row.lstrip(b'\0')), end))
    return rows


@lru_cache(maxsize=32)
def _garment(size, rgba):
    # Content key lets callers reuse crops or modify a source between frames.
    image = Image.frombytes('RGBA', size, rgba)
    alpha = image.getchannel('A')
    spans = _spans(alpha)
    if not spans:
        return None
    pixels = sorted((light, rgb[:3]) for light, rgb in
                    zip(image.convert('L').getdata(), image.getdata()) if rgb[3])
    palette = bytes(c for i in range(256)
                    for c in pixels[(i * (len(pixels) - 1) + 127) // 255][1])
    rows = [(y, image.crop((left, y, right, y + 1))) for y, left, right in spans]
    return palette, rows


def dress(target, source, part):
    """Return a new RGBA frame; empty garments leave the motion frame intact."""
    if part not in ('body', 'lhand', 'rhand'):
        raise ValueError('part must be body, lhand or rhand')
    alpha = target.getchannel('A')
    bounds = alpha.getbbox()
    if not bounds or not all(source.size):
        return target.copy()
    if source.mode != 'RGBA':
        source = source.convert('RGBA')
    garment = _garment(source.size, source.tobytes())
    if garment is None:
        return target.copy()
    palette, rows = garment
    light = target.convert('L')
    # One quantile lookup per pixel, also underneath every garment hole.
    indexed = light.copy()
    indexed.putpalette(palette)
    result = indexed.convert('RGB')
    if part == 'body':
        top, bottom = bounds[1], bounds[3] - 1
        first, last = rows[0][0], rows[-1][0]
        scale = (last - first) / max(1, bottom - top)
        layer = Image.new('RGBA', target.size)
        index = 0
        for y, left, right in _spans(alpha):
            sy = first + (y - top) * scale
            while index + 1 < len(rows) and rows[index + 1][0] - sy < sy - rows[index][0]:
                index += 1
            strip = rows[index][1].resize((right - left, 1), Image.Resampling.NEAREST)
            layer.paste(strip, (left, y))
        shaded = ImageChops.multiply(layer.convert('RGB'), light.point(_SHADE).convert('RGB'))
        result.paste(shaded, mask=layer.getchannel('A'))
    result = ImageChops.screen(result, light.point(_GLINT).convert('RGB'))
    result.putalpha(alpha)
    return result
