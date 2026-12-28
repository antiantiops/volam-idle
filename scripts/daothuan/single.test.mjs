import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JxChar } from '../../src/char/jx-char.js';

const j = new JxChar('', JSON.parse(readFileSync(process.argv[2], 'utf8')));
for (const sex of ['m', 'f']) {
  const data = j.meta.sex[sex];
  const { rows } = data;
  const grips = j.meta, nativeWeapons = j.meta.nativeWeapons;
  assert.ok(nativeWeapons?.length, `${sex}: missing nativeWeapons`);
  assert.ok(grips, `${sex}: missing singleGrips`);
  const weapons = Object.keys(rows).filter(part => /weapon/i.test(part));
  assert.ok(weapons.length, `${sex}: missing weapon parts`);
  const parts = ['body', 'head', 'lhand', 'rhand', ...weapons];
  for (const weapon of nativeWeapons) {
    const l = j.look({ sex, weapon, weaponSkin: weapon, armor: 13, helm: 13 });
    for (const act of ['Attack1', 'Attack2']) {
      const ai = j.actIndex(l, act);
      const alt = ai === 49 ? 44 : 43;
      const label = `${sex}/${weapon}/${act}`;
      const files = () => Object.fromEntries(parts.map(part => [part, j.partFile(l, part, ai)]));
      const before = files();
      j.mixVuHon = true;
      for (const part of parts) {
        const expected = weapons.includes(part) ? before[part] : rows[part][13][alt];
        assert.equal(j.partFile(l, part, ai), expected, `${label}: ${part}`);
      }
      const saved = grips.singleGrips;
      try {
        delete grips.singleGrips;
        assert.deepEqual(files(), before, `${label}: native fallback`);
      } finally {
        grips.singleGrips = saved;
        j.mixVuHon = false;
      }
    }
  }
}
