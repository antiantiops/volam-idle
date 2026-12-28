import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JxChar } from '../../src/char/jx-char.js';

const meta = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const j = new JxChar('', meta);
const actions = [0, 1, 17, 18, 25, 26, 49, 51];

for (const sex of ['m', 'f']) {
  const gear = { sex, armor: 5, helm: 3 };
  const ordinary = j.look({ ...gear, weapon: 6 });
  for (const ai of actions) assert.ok(!j.vuHonMap(ordinary, ai), `${sex} ordinary action ${ai}`);

  for (const weapon of [211, 212, 213, 214, 215, 216, 217, 218, 219, 220, 246, 247]) {
    const req = { ...gear, weapon, weaponSkin: weapon };
    const look = j.look(req);
    const mounted = j.look({ ...req, horse: 1 });
    assert.ok(mounted.riding, `${sex} ${weapon} horse 1`);
    const variant = weapon >= 246 ? 160 : 160 + Math.floor((weapon - 211) / 2);
    const unskinned = weapon <= 212 ? j.look({ ...gear, weapon }) : null;
    for (const ai of actions) {
      const label = `${sex} weapon ${weapon} action ${ai}`;
      assert.equal(j.outfitAct(look, ai), ai, label);
      assert.ok(!j.vuHonMap(mounted, ai), `${label} mounted`);
      for (const [part, code] of Object.entries({ body: 'BD', lhand: 'LH', rhand: 'RH', head: 'HD' })) {
        const token = `_${code}_${part === 'head' ? 160 : variant}_`;
        const path = j.file(j.partFile(look, part, ai))?.[0];
        assert.ok(path?.includes(token), `${label} ${part}: expected ${token}, got ${path}`);
      }
      for (const part of ['lweapon', 'rweapon']) {
        const index = j.partFile(look, part, ai);
        assert.ok(index > 0, `${label} missing ${part}`);
        assert.equal(index, meta.sex[sex].rows[part][weapon][ai], `${label} ${part}`);
      }
      if (unskinned) {
        const path = j.file(j.partFile(unskinned, 'body', ai))?.[0];
        assert.ok(path?.includes('_BD_164_'), `${label} default body: ${path}`);
      }
    }
    const ids = { helm: 3, armor: 5, weapon, horse: 0, mantle: 0 };
    assert.deepEqual(look.ids, ids);
    if (unskinned) assert.deepEqual(unskinned.ids, ids);
  }
}
