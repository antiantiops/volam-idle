import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JxChar } from '../../src/char/jx-char.js';

const meta = JSON.parse(readFileSync(new URL('../../assets/web/jxchar/jxchar.json', import.meta.url), 'utf8'));
const j = new JxChar('', meta);

for (const sex of ['m', 'f']) for (const weapon of [211, 212]) {
  for (const [helm, armor] of [[19, 19], [3, 5], [1, 1], [19, 5], [3, 19]]) {
    const look = j.look({ sex, weapon, helm, armor });
    for (const act of ['NormalStand1', 'NormalWalk', 'FightRun', 'Attack1']) {
      const label = `${sex}/${weapon}/${helm}/${armor}/${act}`;
      const ai = j.actIndex(look, act);
      assert.ok(Number.isInteger(ai) && ai >= 0, label);
      const outfit = j.outfitAct(look, ai);
      for (const [part, id] of Object.entries({ body: armor, head: helm, lhand: armor, rhand: armor })) {
        const index = j.partFile(look, part, ai);
        assert.equal(index, meta.sex[sex].rows[part][id][outfit], `${label} ${part}`);
        assert.ok(index > 0, `${label} ${part}`);
        assert.doesNotMatch(j.file(index)[0], /\.png$/i, `${label} ${part}`);
      }
      for (const part of ['lweapon', 'rweapon']) {
        const path = j.file(j.partFile(look, part, ai))[0];
        const pose = {NormalStand1:'ST01', NormalWalk:'WK05', FightRun:weapon === 211 ? 'RN05' : 'RN06', Attack1:'AT08'}[act];
        assert.equal(path, `daothuan/${sex === 'm' ? 'MA' : 'FM'}_${part === 'lweapon' ? 'LW' : 'RW'}_164_${pose}.png`, `${label} ${part}`);
      }
      const grips = meta.grips[sex][weapon + 8][ai];
      assert.ok(Array.isArray(grips) && grips.length > 0 && grips.length % 32 === 0 &&
        grips.every(Number.isInteger), `${label} grips`);
      assert.deepEqual(look.ids, { helm, armor, weapon, horse: 0, mantle: 0 }, label);
    }
  }
}
