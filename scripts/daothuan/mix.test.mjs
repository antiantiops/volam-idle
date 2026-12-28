import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JxChar } from '../../src/char/jx-char.js';

const j = new JxChar('', JSON.parse(readFileSync(process.argv[2], 'utf8')));
for (const sex of ['m', 'f']) {
  const { rows } = j.meta.sex[sex];
  const hands = ['lhand', 'rhand'];
  const weapons = Object.keys(rows).filter(part => /weapon/i.test(part));
  assert.ok(weapons.length, `${sex}: missing weapon parts`);
  const parts = ['head', 'body', ...hands, ...weapons];
  for (const weapon of [211, 212, 219, 220]) {
    const l = j.look({ sex, weapon, weaponSkin: weapon, armor: 13, helm: 13 });
    for (const act of ['NormalStand1', 'NormalWalk', 'FightRun', 'Attack1', 'Attack2']) {
      const ai = j.actIndex(l, act);
      const attack = act.startsWith('Attack');
      const alt = attack ? (weapon % 2 ? 47 : 48) : (act === 'NormalStand1' ? 7 : 24);
      const label = `${sex}/${weapon}/${act}`;
      const files = () => Object.fromEntries(parts.map(part => [part, j.partFile(l, part, ai)]));
      const before = files();
      const main = j.mainPart(l, ai);
      assert.equal(j.outfitAct(l, ai), ai, `${label}: original action`);

      j.mixVuHon = true;
      assert.equal(j.outfitAct(l, ai), attack ? alt : ai, `${label}: mixed action`);
      if (!attack) assert.equal(j.mainPart(l, ai), 'rhand', `${label}: main part`);
      for (const part of parts) {
        const unchanged = weapons.includes(part) || (!attack && hands.includes(part));
        const expected = unchanged ? before[part] : rows[part][13][alt];
        assert.equal(j.partFile(l, part, ai), expected, `${label}: ${part}`);
      }

      j.mixVuHon = false;
      assert.deepEqual(files(), before, `${label}: restored files`);
      assert.equal(j.mainPart(l, ai), main, `${label}: restored main part`);
      assert.equal(j.outfitAct(l, ai), ai, `${label}: restored action`);
    }
  }
}
