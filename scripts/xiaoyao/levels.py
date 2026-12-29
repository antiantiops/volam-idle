import json
import math
import operator
import re
from pathlib import Path

NUMBER = r'(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?'
NAME = r'[A-Za-z_]\w*'
OPS = {'+': operator.add, '-': operator.sub, '*': operator.mul, '/': operator.truediv}


def parse(text):
    tokens = re.findall(fr'--[^\n]*|{NUMBER}|{NAME}|\S', text)
    tokens = [t for t in tokens if not t.startswith('--')] + ['', '']
    i = 0

    def take(expected=None):
        nonlocal i
        t = tokens[i]
        if expected is not None and t != expected:
            raise ValueError(f'expected {expected!r} at token {i}: {tokens[i:i+10]}')
        i += 1
        return t

    def expr(priority=0):
        t = take()
        if t in ('+', '-'):
            value = OPS[t](0, expr(3))
        elif t == '(':
            value = expr()
            take(')')
        elif t == 'SkillExpFunc':
            take('(')
            args = [expr()]
            for _ in range(4):
                take(',')
                args.append(expr())
            take(')')
            E, a, L, T, R = args
            value = math.floor(E * a ** (L - 1) * T * R / 2)
        elif re.fullmatch(NUMBER, t):
            value = int(t) if t.isdigit() else float(t)
        else:
            raise ValueError(f'expected number at token {i-1}: {tokens[i-1:i+9]}')
        while tokens[i] in OPS:
            rank = 2 if tokens[i] in ('*', '/') else 1
            if rank <= priority:
                break
            value = OPS[take()](value, expr(rank))
        return value

    def table():
        take('{')
        data = {}
        index = 1
        while tokens[i] != '}':
            if tokens[i] == '[':
                take('[')
                key = expr()
                take(']')
                take('=')
            elif re.fullmatch(NAME, tokens[i]) and tokens[i+1] == '=':
                key = take()
                take('=')
            else:
                key = index
                index += 1
            data[key] = table() if tokens[i] == '{' else expr()
            if tokens[i] not in (',', ';'):
                break
            take()
        take('}')
        return data

    take('SKILLS')
    take('=')
    skills = table()
    if tokens[i] == ';':
        take(';')
    take('')
    return skills


def interpolate(points, level):
    if not points:
        return 0
    left = right = points[0]
    for point in points[1:]:
        left, right = right, point
        if level <= right[0]:
            break
    x, y = left
    u, v = right
    if u == x:
        return math.floor(y)
    return math.floor((y * (u - x) + (level - x) * (v - y)) / (u - x))



def block(name, start, end):
    lines = Path(f'cl/script/skill/{name}.lua').read_text('latin1').split('\n')
    text = re.sub(r'--[^\n]*', '', '\n'.join(lines[start-1:end]))
    text = re.sub(r'skill_desc\s*=\s*function\s*\(level\).*?\bend\b\s*,?\s*(?=\w+\s*=|})', '', text, flags=re.S)
    return re.sub(r',\s*(?:LineWith8Byte|Conic)\b', '', text)


ids = {*range(1881,1899), *range(1901,1904), *range(1905,1913), 1928}
rows = [line.split(b'\t') for line in Path('sv/settings/skills.txt').read_bytes().split(b'\n')]
main = block('xiaoyao', 12, 466)
assert 'function' not in main, [s for s in main.splitlines() if 'function' in s]
skills = parse(main) | parse('SKILLS={' + block('advancedskill', 4, 26) + '}')
result = {}
for row in rows:
    if len(row)<3 or not row[2].isdigit() or int(row[2]) not in ids:
        continue
    sid, cap = int(row[2]), int(row[53])
    assert sid not in result and cap > 0, (sid, cap)
    levels = result[sid] = {}
    for i in range(71,111,2):
        attr, key = (v.decode('latin1').strip() for v in row[i:i+2])
        if not attr or attr == 'skill_desc':
            continue
        data = skills.get(key, {}).get(attr)
        if data is None:
            print('missing',sid,attr,key)
            continue
        curves = [[(p[1], p[2]) for p in data.get(j, {}).values()] for j in range(1,4)]
        for level in range(1,cap+1):
            levels.setdefault(level,{})[attr] = [interpolate(c,level) for c in curves]
assert result.keys() == ids, ids-result.keys()
import math
for level in range(1, 21):
    result[1883][level]['deadlystrikeenhance_p'][0] = math.floor(16 + 19 * (level * level - 1) / (400 - 1))
assert [result[1883][level]['deadlystrikeenhance_p'][0] for level in (1, 10, 20)] == [16, 20, 35]
for sid in (1891,1894,1896,1911,1910):
    xp = [v['skill_skillexp_v'][0] for v in result[sid].values() if 'skill_skillexp_v' in v]
    print(sid, 'XP', xp)
    assert bool(xp) == (sid != 1910)
Path('levels.json').write_text(json.dumps(result, indent=2, allow_nan=False)+'\n')
