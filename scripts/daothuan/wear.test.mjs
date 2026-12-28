import assert from 'node:assert/strict';
import { closeSync, openSync, readFileSync, readSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { JxChar } from '../../src/char/jx-char.js';

const input = process.argv[2];
assert.ok(input, 'Usage: node wear.test.mjs path/to/jxchar.json');
const meta = JSON.parse(readFileSync(input, 'utf8'));
const j = new JxChar('', meta);
const actions = [0, 1, 17, 18, 25, 26, 49, 51];
const parts = ['body', 'lhand', 'rhand', 'head'];
const weapons = ['lweapon', 'rweapon'];
const sheets = new Map();
const positive = n => Number.isSafeInteger(n) && n > 0;
assert.ok(Array.isArray(meta.nativeWeapons) && meta.nativeWeapons.length && meta.nativeWeapons.every(positive));

function checkSheet([path, count, dirs, frames]) {
  assert.match(path, /^wear\/(?:[^/\\]+\/)*[^/\\]+\.png$/);
  assert.ok(!path.split('/').includes('..'), path);
  assert.ok(positive(dirs) && positive(frames) && count === dirs * frames, path);
  if (sheets.has(path)) return assert.equal(sheets.get(path), count, path);
  const file = join(dirname(input), path);
  const header = Buffer.alloc(24);
  const fd = openSync(file, 'r');
  try {
    assert.equal(readSync(fd, header, 0, header.length, 0), header.length, path);
  } finally {
    closeSync(fd);
  }
  assert.equal(header.toString('hex', 0, 16), '89504e470d0a1a0a0000000d49484452', path);
  const width = header.readUInt32BE(16), height = header.readUInt32BE(20);
  assert.ok(width && height, path);
  const rects = JSON.parse(readFileSync(file.slice(0, -4) + '.json', 'utf8'));
  assert.ok(Array.isArray(rects), path);
  assert.equal(rects.length, count, path);
  for (const [i, { x, y, w, h, ox, oy }] of rects.entries()) {
    assert.ok([x, y, w, h].every(Number.isSafeInteger) && x >= 0 && y >= 0 && w >= 0 && h >= 0 &&
      x + w <= width && y + h <= height && Number.isFinite(ox) && Number.isFinite(oy), `${path} frame ${i}`);
  }
  sheets.set(path, count);
}

function fallback(req) {
  const look = j.look(req);
  assert.equal(look.riding, !!req.horse, look.key);
  for (const ai of actions) {
    assert.ok(!j.vuHonMap(look, ai), `${look.key} fallback ${ai}`);
    for (const part of parts) {
      const index = j.partFile(look, part, ai);
      const expected = meta.sex[look.sex].rows[part]?.[look.parts[part]]?.[j.outfitAct(look, ai)] || 0;
      assert.equal(index, expected, `${look.key} fallback ${part} ${ai}`);
      if (index) assert.ok(!j.file(index)[0].startsWith('wear/'), `${look.key} ${part} ${ai}`);
    }
  }
}

let cases = 0;
for (const sex of ['m', 'f']) {
  for (let armor = 1; armor <= 46; armor++) {
    for (let helm = 1; helm <= 21; helm++) {
      const gear = { sex, armor, helm };
      fallback({ ...gear, weapon: 6 });
      for (const weapon of meta.nativeWeapons) {
        for (const req of [{ ...gear, weapon, weaponSkin: weapon }, { ...gear, weapon }]) {
          fallback({ ...req, horse: 1 });
          const look = j.look(req);
          const row = !req.weaponSkin && (weapon === 211 || weapon === 212) ? weapon + 8 : weapon;
          assert.equal(look.weaponRow, row, look.key);
          for (const ai of actions) {
            const label = `${sex} armor ${armor} helm ${helm} weapon ${weapon} row ${row} action ${ai}`;
            const map = j.vuHonMap(look, ai);
            assert.ok(map, label);
            assert.equal(j.outfitAct(look, ai), ai, label);
            for (const part of parts) {
              const id = part === 'head' ? helm : armor;
              const index = meta.vuHonWear[sex][part][id][ai];
              const msg = `${label} ${part}`;
              assert.ok(positive(index) && positive(map[part]), msg);
              assert.equal(j.partFile(look, part, ai), index, msg);
              const file = j.file(index), native = j.file(map[part]);
              assert.ok(file?.[0]?.startsWith('wear/') && file[0].endsWith('.png') && native, msg);
              for (let k = 1; k <= 3; k++) assert.equal(file[k], native[k], msg);
            }
            for (const part of weapons) {
              const index = j.partFile(look, part, ai);
              assert.ok(positive(index) && !j.file(index)[0].startsWith('wear/'), `${label} ${part}`);
              assert.equal(index, map[part], `${label} ${part}`);
              assert.equal(index, meta.sex[sex].rows[part][row][ai], `${label} ${part}`);
            }
            cases++;
          }
        }
      }
    }
  }
}
for (const file of meta.files) if (file?.[0]?.startsWith('wear/')) checkSheet(file);
assert.ok(sheets.size);
console.log(`wear: ${cases} native action cases, ${sheets.size} unique PNG/JSON pairs; ordinary and mounted fallbacks OK`);
