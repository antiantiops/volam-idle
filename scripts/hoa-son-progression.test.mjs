import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { hamChieu } = require('../may-chu/do.js');
const skills = JSON.parse(readFileSync(new URL('../assets/web/skill/skills.json', import.meta.url))).skills;
const vocong = JSON.parse(readFileSync(new URL('../assets/web/vocong/vocong.json', import.meta.url)));
const catalog = Object.values(skills).filter((s) => s.prop === 'Hoa Sơn' && s.req >= 10 && s.req <= 150 && s.exp === 1 && s.id !== 1370);
const regular = [1347, 1349, 1350, 1351, 1354, 1355, 1358, 1360, 1372, 1374, 1375, 1376, 1380];
const exp = [1364, 1382, 1365, 1369, 1384];
const expected = [...regular, ...exp].sort((a, b) => a - b);
const catalogIds = [1363, 1364, 1365, 1368, 1369, 1382, 1384, 1420, 1421];
assert.deepEqual(catalog.map((s) => s.id).sort((a, b) => a - b), catalogIds);
assert.equal(expected.length, 18);
for (const id of expected) {
  assert.ok(skills[id], `playable catalog skill ${id}`);
  assert.ok(vocong.sk[id], `vocong entry ${id}`);
}

const run = (overrides, id, rank = 25) => {
  const h = { fac: 10, facKey: 'huashan', lvl: 150, skills: { [id]: rank }, ...overrides };
  hamChieu(h);
  return h.skills[id];
};
for (const id of regular) {
  const req = skills[id].req;
  assert.equal(run({ lvl: req - 1 }, id), undefined, `locked before req ${id}`);
  assert.equal(run({ lvl: req }, id), 1, `first rank at req ${id}`);
  assert.equal(run({ lvl: 150 }, id, 99), Math.min(skills[id].max, 150 - req + 1), `regular cap ${id}`);
  assert.equal(run({ fac: 1 }, id), undefined, `wrong faction ${id}`);
  assert.equal(run({ facKey: 'other' }, id), undefined, `wrong faction key ${id}`);
}
for (const id of exp) {
  const req = skills[id].req;
  assert.equal(run({ lvl: req - 1 }, id), undefined, `EXP locked before req ${id}`);
  assert.equal(run({ lvl: req }, id), 20, `EXP default rank at req ${id}`);
  assert.equal(run({ fac: 1 }, id), undefined, `EXP wrong faction ${id}`);
  assert.equal(run({ facKey: 'other' }, id), undefined, `EXP wrong faction key ${id}`);
  assert.equal(run({}, id), 20, `EXP cap ${id}`);
}
for (const id of [1363, 1368, 1420, 1421]) assert.equal(run({}, id), undefined, `non-playable helper ${id}`);
for (const rank of [0, -1, 1.5, '2', true]) assert.equal(run({}, 1364, rank), undefined, `invalid EXP rank ${String(rank)}`);
assert.equal(run({ lvl: 150, skMin: { 1364: 20 } }, 1364), 20, 'book minimum preserved');

console.log('hoa-son-progression: 18 playable IDs (13 regular + 5 EXP), level gates/caps, helper rejection, faction guards, invalid ranks passed');
