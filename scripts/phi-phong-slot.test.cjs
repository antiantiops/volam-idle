'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'phi-phong-slot-'));
process.env.VL_DU_LIEU = root;
const D = require('../may-chu/do');
const items = require('../assets/web/item/items.json').items;
const armorKey = items.find((x) => x.g === 'armor').k;
const capeKey = 'cape:09';
assert.ok(items.some((x) => x.k === armorKey), 'armor must come from items.json');
assert.equal(D.timMon(capeKey, 1)[0]?.k, capeKey, 'cape must be a known public catalog item');
const hero = (extra = {}) => ({ name: 'synthetic', uN: 1, bag: [], equip: { Body: { u: 1, k: armorKey, s: 0, d: [], m: 1 } }, ...extra });
const equipped = (h) => Object.values(h.equip).find((x) => x.k === armorKey);
const removeCape = (h, xy) => D.lam(h, { act: 'thao', slot: 'Mantle', ...(xy || {}) }, 'test');

try {
  const old = hero({ phiPhong: 9 });
  D.chuan(old);
  assert.equal(equipped(old).pp, 9);
  assert.equal(equipped(old).ppMon.k, capeKey);
  const armor = equipped(old);
  removeCape(old);
  assert.equal(old.bag.length, 1);
  assert.equal(old.bag[0].k, capeKey);
  assert.equal(equipped(old), armor);
  assert.equal('pp' in armor, false);
  assert.equal('ppMon' in armor, false);
  const once = JSON.stringify(old);
  assert.throws(() => removeCape(old), /Không có Phi Phong để tháo/);
  assert.equal(JSON.stringify(old), once);

  const rawLegacy = hero();
  rawLegacy.equip.Body.pp = 9;
  D.chuan(rawLegacy);
  const rawArmor = equipped(rawLegacy);
  assert.equal(rawArmor.ppMon.k, 'cape:09');
  assert.equal('h' in rawLegacy, false);
  removeCape(rawLegacy);
  assert.equal(rawLegacy.bag.length, 1);
  assert.equal(rawLegacy.bag[0].k, 'cape:09');
  assert.equal(equipped(rawLegacy), rawArmor);

  const temporary = hero();
  temporary.equip.Body.pp = 9;
  temporary.equip.Body.ppMon = { k: capeKey, kbh: 1, kbhHet: Date.now() + 60_000 };
  D.chuan(temporary);
  assert.equal(equipped(temporary).ppMon.kbh, 1);
  assert.equal(equipped(temporary).ppMon.kbhHet > Date.now(), true);
  removeCape(temporary);
  assert.equal(temporary.bag[0].kbh, 1);
  assert.equal(temporary.bag[0].kbhHet > Date.now(), true);

  const full = hero();
  full.bag = Array.from({ length: 60 }, (_, i) => ({ u: i + 2, k: 'cape:09', n: 1, x: i % 6, y: Math.floor(i / 6) }));
  full.equip.Body.pp = 9;
  full.equip.Body.ppMon = { k: capeKey };
  const fullBefore = JSON.stringify(full);
  assert.throws(() => removeCape(full), /Hành trang đầy/);
  assert.equal(JSON.stringify(full), fullBefore);

  for (const xy of [{ x: -1, y: 0 }, { x: 0, y: -1 }]) {
    const h = hero(); h.equip.Body.pp = 9; h.equip.Body.ppMon = { k: capeKey };
    const before = JSON.stringify(h);
    assert.throws(() => removeCape(h, xy), /Chỗ đó không đủ ô trống/);
    assert.equal(JSON.stringify(h), before);
  }
  const locked = hero({ khoa: 1 }); locked.equip.Body.pp = 9; locked.equip.Body.ppMon = { k: capeKey };
  const lockedBefore = JSON.stringify(locked);
  assert.throws(() => removeCape(locked), /Rương và trang bị đang khóa/);
  assert.equal(JSON.stringify(locked), lockedBefore);

  const unknown = hero({ phiPhong: 99 });
  D.chuan(unknown);
  assert.equal(unknown.phiPhong, 99);
  assert.equal('pp' in equipped(unknown), false);
  assert.equal('ppMon' in equipped(unknown), false);

  const expired = hero();
  expired.equip.Body.pp = 9;
  expired.equip.Body.ppMon = { k: capeKey, het: Date.now() - 1 };
  const bagBefore = JSON.stringify(expired.bag);
  D.chuan(expired);
  assert.equal('pp' in equipped(expired), false);
  assert.equal('ppMon' in equipped(expired), false);
  assert.equal(JSON.stringify(expired.bag), bagBefore);

  console.log('PASS legacy conversion/removal, insurance, atomic failures, unknown and expired Phi Phong');
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
