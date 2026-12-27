import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JxChar} from '../src/char/jx-char.js';
const meta = JSON.parse(readFileSync(new URL('../assets/web/jxchar/jxchar.json', import.meta.url)));
const jx = new JxChar('', meta);
for (const sex of ['m','f']) for (const weapon of [211,212,5]) for (const horse of [0,1]) {
  const look = jx.look({sex,weapon,horse});
  assert.equal(look.ids.weapon, weapon);
  assert.equal(look.riding, !!horse);
  const a = meta.sex[sex].assoc;
  for (const act of horse || weapon === 5 ? ['NormalStand1','FightRun','Attack1'] : a.logical) {
    const ai = jx.actIndex(look, act);
    assert(jx.frameCount(look, act) > 0 && jx.partFile(look, 'body', ai), `${sex}/${weapon}/${horse}/${act}`);
    if (horse || weapon === 5) assert.equal(ai, (horse ? a.ride : a.walk)[weapon-1][a.logical.indexOf(act)]);
  }
}
