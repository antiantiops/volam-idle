import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JxChar} from '../src/char/jx-char.js';

const meta = JSON.parse(readFileSync(new URL('../assets/web/jxchar/jxchar.json', import.meta.url)));
meta.nativeWeapons = [211,212,213,214,215,216,217,218,219,220,246,247];
const j = new JxChar('', meta);
let fallbacks = 0, supported = 0, unsupported = 0;
for (const sex of ['m','f']) for (const weapon of meta.nativeWeapons) for (const horse of [0,1]) {
  const s = meta.sex[sex], a = s.assoc;
  s.rows.rweapon[weapon] = [];
  const look = j.look({sex,weapon,horse});
  assert.equal(look.parts.rweapon, weapon);
  const body = s.rows.body[look.parts.body];
  const row = (horse ? a.ride : a.walk)[weapon - 1];
  for (const [i, act] of a.logical.entries()) {
    const ai = row[i], label = `${sex}/${weapon}/${horse}/${act}`;
    if (ai === -1) {
      assert.equal(j.actIndex(look, act), -1, label);
      unsupported++;
      continue;
    }
    assert(Number.isInteger(ai) && ai >= 0, label);
    if (!j.partFile(look, 'body', ai)) {
      const fallback = j.actIndex(look, act);
      assert(fallback >= 0 && j.partFile(look, 'body', fallback), `${label} fallback ${fallback}`);
      fallbacks++;
    }
    const original = body[ai], length = body.length, present = Object.hasOwn(body, ai);
    try {
      body[ai] = 1;
      assert.equal(j.actIndex(look, act), ai, label);
      supported++;
    } finally {
      if (present) body[ai] = original;
      else delete body[ai];
      body.length = length;
    }
  }
}
console.log({fallbacks, supported, unsupported, total: supported + unsupported});
