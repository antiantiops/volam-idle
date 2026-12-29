import ast
import json
import re
from pathlib import Path

# Load trusted Python parser only, never generation code or Lua.
source = Path(__file__).resolve().parents[1] / 'xiaoyao' / 'levels.py'
tree = ast.parse(source.read_text(), filename=str(source))
stop = next(i for i, node in enumerate(tree.body) if isinstance(node, ast.Assign)
            and any(isinstance(t, ast.Name) and t.id == 'ids' for t in node.targets))
tree.body = tree.body[:stop]
parser = {'__name__': 'xiaoyao_parser', '__file__': str(source)}
exec(compile(tree, str(source), 'exec'), parser)
parse, interpolate = parser['parse'], parser['interpolate']

lines = Path('cl/script/skill/mingjiao.lua').read_text('latin1').split('\n')
for start, end in [(43, 47), (66, 70), (162, 168), (335, 352)]:
    desc = re.sub(r'--[^\n]*', '', '\n'.join(lines[start-1:end]))
    if not re.fullmatch(r'\s*skill_desc\s*=\s*function\s*\(level\).*?\bend\b\s*,?\s*', desc, re.S) or re.search(r'\bend\s*,\s*\w+\s*=', desc):
        raise ValueError(f'Unexpected skill_desc {start}:{end}: {desc!r}')
    lines[start-1:end] = [''] * (end-start+1)
text = re.sub(r'--[^\n]*', '', '\n'.join(lines[4:381]))
text = re.sub(r',\s*(?:LineWith8Byte|Conic)\b', '', text)
text = re.sub(r'\bEXP_PER\b', '300', text)
if 'function' in text:
    raise ValueError('Unparsed function in mingjiao')
skills = parse(text)

ids = set(range(1737, 1766))
result = {}
for line in Path('sv/settings/skills.txt').read_bytes().split(b'\n'):
    row = line.split(b'\t')
    if len(row) < 3 or not row[2].isdigit() or int(row[2]) not in ids:
        continue
    sid, cap = int(row[2]), int(row[53])
    if sid in result or cap < 1 or len(row) < 111:
        raise ValueError((sid, cap, len(row)))
    levels = result[sid] = {level: {} for level in range(1, cap + 1)}
    seen = {}
    for i in range(71, 111, 2):
        attr, key = (v.decode('latin1').strip() for v in row[i:i+2])
        if not attr or attr == 'skill_desc':
            continue
        if attr in seen:
            if seen[attr] != key:
                raise ValueError(f'{sid}: conflicting {attr}: {seen[attr]} vs {key}')
            print(f'{sid}: repeated identical reference {key}.{attr} at column {i}')
            continue
        seen[attr] = key
        if attr not in skills.get(key, {}):
            if (str(sid), key, attr) == ('1742', 'thauthien_hoannhat_t2', 'poisonres_p'):
                print(f'{sid}: skipping {key}.{attr} (commented out in mingjiao.lua:50)')
                continue
            raise ValueError(f'{sid}: missing {key}.{attr}')
        data = skills[key][attr]
        curves = [[(p[1], p[2]) for p in data.get(j, {}).values()] for j in range(1, 4)]
        if not any(curves) or not data.keys() <= {1, 2, 3}:
            raise ValueError((sid, key, attr, data))
        for level, values in levels.items():
            values[attr] = [interpolate(curve, level) if curve else 0 for curve in curves]
if ids != result.keys():
    raise ValueError(f'Missing IDs: {sorted(ids - result.keys())}')
payload = json.dumps(result, separators=(',', ':'), allow_nan=False)
with Path('levels.json').open('x') as out:
    out.write(payload)
print(len(result), 'skills,', sum(map(len, result.values())), 'levels,', sum(len(v[1]) for v in result.values()), 'stats,', len(payload), 'bytes')
