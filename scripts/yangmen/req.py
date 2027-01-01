import json
from pathlib import Path

source = Path('assets/web/skill/skills.json')
target = Path('overlay') / source
skills = json.loads(source.read_text(encoding='utf-8'))
expected = [10, 10, 20, 20, 30, 40, 40, 50, 50, 60, 60, 70, 70, 70]
ids = [str(i) for i in range(1766, 1780)]
old = [skills['skills'][key]['req'] for key in ids]
if old != expected or any(type(value) is not int for value in old):
    raise ValueError(f'Unexpected req for 1766..1779: {old!r}')

for key in ids:
    skills["skills"][key]["unlockLevel"] = skills["skills"][key]["req"]
    skills['skills'][key]['req'] -= 10

target.parent.mkdir(parents=True, exist_ok=True)
target.write_text(json.dumps(skills, ensure_ascii=False, separators=(',',':')) + '\n', encoding='utf-8')
actual = json.loads(target.read_text(encoding='utf-8'))
assert actual == skills
assert [actual['skills'][key]['req'] for key in ids] == [value - 10 for value in expected]
