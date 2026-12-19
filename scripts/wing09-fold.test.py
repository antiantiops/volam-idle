"""Check the baked MU09 side poses stay behind the shoulder hinge."""
import hashlib
import json
from pathlib import Path
import subprocess

wing = Path(__file__).resolve().parents[1] / 'assets/web/jxchar/wing'
file = wing / 'wing-09.png'
entry = json.loads((wing / 'manifest.json').read_text())['09']
assert entry['revision'] == hashlib.sha256(file.read_bytes()).hexdigest()[:12]
assert entry['frames'] == 9
assert entry['timesMs'] == [0, 42, 83, 125, 167, 208, 250, 292, 333]
width = 160 * entry['frames']
rgba = subprocess.check_output(['convert', str(file), '-depth', '8', 'rgba:-'])
assert len(rgba) == width * 1120 * 4
for direction in (2, 6):
    for frame in range(entry['frames']):
        visible = [(x, y) for y in range(140) for x in range(160)
                   if rgba[((direction * 140 + y) * width + frame * 160 + x) * 4 + 3] >= 64]
        assert visible, (direction, frame, 'empty frame')
        # Allow three pixels around the baked x=80 hinge for attachment.
        assert all(77 <= x < 159 if direction == 2 else 0 < x <= 83 for x, _ in visible), (direction, frame, 'forward fold')
        assert all(0 < y < 139 for _, y in visible), (direction, frame, 'clipped frame')
print('Wing09: 18/18 side phases behind hinge')
