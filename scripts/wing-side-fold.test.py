"""Check baked MU02, MU08, MU44 side poses, bounds, timing, hashes, uniqueness, and loop."""
import hashlib
import json
from pathlib import Path
import subprocess

wing = Path(__file__).resolve().parents[1] / 'assets/web/jxchar/wing'
manifest = json.loads((wing / 'manifest.json').read_text())
SPECS = [
    ('02', [0, 42, 83, 125, 167, 208, 250, 292], (2, 6)),
    ('08', [0, 42, 83, 125, 167, 208, 250, 292, 333], (2,)),
    ('44', [0, 42, 83, 125, 167, 208, 250, 292, 333], (2, 6)),
]

for wing_id, times, dirs in SPECS:
    file = wing / f'wing-{wing_id}.png'
    entry = manifest[wing_id]
    assert entry['revision'] == hashlib.sha256(file.read_bytes()).hexdigest()[:12], wing_id
    assert entry['frames'] == len(times), wing_id
    assert entry['timesMs'] == times, wing_id
    width = 160 * entry['frames']
    rgba = subprocess.check_output(['convert', str(file), '-depth', '8', 'rgba:-'])
    assert len(rgba) == width * 1120 * 4, wing_id
    for direction in dirs:
        poses = []
        for frame in range(entry['frames']):
            visible = [(x, y) for y in range(140) for x in range(160)
                       if rgba[((direction * 140 + y) * width + frame * 160 + x) * 4 + 3] >= 64]
            assert visible, (wing_id, direction, frame, 'empty frame')
            assert all(77 <= x < 159 if direction == 2 else 0 < x <= 83 for x, _ in visible), (wing_id, direction, frame, 'forward fold')
            assert all(0 < y < 139 for _, y in visible), (wing_id, direction, frame, 'clipped frame')
            frame_bytes = b''.join(
                rgba[((direction * 140 + y) * width + frame * 160) * 4:((direction * 140 + y) * width + (frame + 1) * 160) * 4]
                for y in range(140)
            )
            poses.append(hashlib.sha256(frame_bytes).digest())
        assert len(set(poses)) >= 4, (wing_id, direction, 'too few unique frames')
        assert poses[0] == poses[-1], (wing_id, direction, 'loop mismatch')
print('Wing02/08/44: side poses verified')
