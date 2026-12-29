import ast
import json
from pathlib import Path

# Load trusted Python parser only, never Xiaoyao's generation code or Lua.
source = Path(__file__).resolve().parents[1] / 'xiaoyao' / 'levels.py'
tree = ast.parse(source.read_text(), filename=str(source))
stop = next(i for i, node in enumerate(tree.body) if isinstance(node, ast.Assign)
            and any(isinstance(t, ast.Name) and t.id == 'ids' for t in node.targets))
tree.body = tree.body[:stop]
parser = {'__name__': 'xiaoyao_parser', '__file__': str(source)}
exec(compile(tree, str(source), 'exec'), parser)
block, parse, interpolate = (parser[k] for k in ('block', 'parse', 'interpolate'))

skills = {}
for name, start, end in [('yangmen', 5, 310), ('advancedskill', 197, 218), ('skillenhance', 1370, 1397)]:
    text = block(name, start, end)
    if 'function' in text:
        raise ValueError(f'Unparsed function in {name}')
    tables = parse(text if name == 'yangmen' else 'SKILLS={' + text + '}')
    assert not skills.keys() & tables.keys(), name
    skills.update(tables)
assert {'ym_adskill', 'yangmen_bow', 'yangmen_spear'} <= skills.keys()

ids = {*range(1766, 1793), 1795, 1798, 1799, *range(1804, 1810)}
result = {}
for line in Path('sv/settings/skills.txt').read_bytes().split(b'\n'):
    row = line.split(b'\t')
    if len(row) < 3 or not row[2].isdigit() or int(row[2]) not in ids:
        continue
    sid, cap = int(row[2]), int(row[53])
    assert sid not in result and cap == {1779: 30, 1787: 25, 1795: 25}.get(sid, 20), (sid, cap)
    levels = result[sid] = {level: {} for level in range(1, cap + 1)}
    seen = set()
    for i in range(71, 111, 2):
        attr, key = (v.decode('latin1').strip() for v in row[i:i+2])
        if not attr or attr == 'skill_desc':
            continue
        if attr in seen:
            raise ValueError(f'{sid}: duplicate {key}.{attr}')
        seen.add(attr)
        if attr not in skills.get(key, {}):
            if sid in (1786, 1809) and (key, attr) == ('yangmen_spear', 'skill_appendskillrandcomb'):
                print(f'{sid}: skipping absent {key}.{attr}')
                continue
            raise ValueError(f'{sid}: missing {key}.{attr}')
        data = skills[key][attr]
        curves = [[(p[1], p[2]) for p in data.get(j, {}).values()] for j in range(1, 4)]
        assert any(curves) and data.keys() <= {1, 2, 3}, (sid, key, attr)
        for level, values in levels.items():
            values[attr] = [interpolate(c, level) for c in curves]

assert result.keys() == ids and len(result) == 36 and 1797 not in result
for sid, expected in [(1785, [1, 2, 5]), (1786, [10, 52, 100])]:
    assert [result[sid][n]['physicsenhance_p'][0] for n in (1, 10, 20)] == expected, sid
    assert all(v['skill_skillexp_v'][0] == 1000 for v in result[sid].values()), sid
for n in (1, 20, 25):
    assert result[1787][n]['autoattackskill'] == [1795 * 256 + n, -1, 10 * 18 * 256 + (20 if n == 1 else 50)]
output = json.dumps(result, indent=2, allow_nan=False) + '\n'
with Path('levels.json').open('x') as f:
    f.write(output)
