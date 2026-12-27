const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

 test('Ba Lăng: cộng điểm chiêu phái 11–14 và giữ điểm khi tải lại', async t => {
  const rules = await import('../src/game/rules.js');
  const file = path.resolve(__dirname, '../assets/web/skill/skills.json');
  const read = fs.readFileSync;
  const data = JSON.parse(read(file, 'utf8'));
  const factions = [3, 4, 0, 1].map((series, i) => {
    const id = 11 + i, skill = 99000 + id;
    assert.equal(data.skills[skill], undefined);
    data.skills[skill] = { id: skill, req: 80, exp: 0, max: 2, target: { enemy: 1 }, lv: {} };
    return { id, key: `demo${id}`, series, camp: 3, nhap: 1, skills: [skill], tiers: { 80: [skill] } };
  });
  data.factions.push(...factions);
  const mock = t.mock.method(fs, 'readFileSync', (name, ...args) =>
    name === file ? JSON.stringify(data) : read(name, ...args));
  let DO;
  try {
    DO = require('../may-chu/do.js');
  } finally {
    mock.mock.restore();
  }

  for (const { id, key, skills: [skill] } of factions) {
    const check = (rank, overrides = {}) => {
      const hero = { lvl: 90, fac: id, facKey: key, skills: { [skill]: rank }, ...overrides };
      DO.hamChieu(hero);
      return rules.fixPoints(hero);
    };
    const hero = rules.fixPoints({ lvl: 90, fac: id, facKey: key, skills: {} });
    assert.equal(hero.skPts, 89);
    hero.skills[skill] = 1;
    DO.hamChieu(hero);
    rules.fixPoints(hero);
    assert.equal(hero.skPts, 88);
    const saved = rules.fixPoints(JSON.parse(JSON.stringify(hero)));
    assert.equal(saved.skills[skill], 1);
    assert.equal(saved.skPts, 88);
    for (const bad of [{ fac: 1 }, { facKey: 'other' }, { lvl: 79 }, { lvl: 90.5 }])
      assert.deepEqual(check(1, bad).skills, {});
    for (const rank of [0, -1, 1.5, NaN, '1']) assert.deepEqual(check(rank).skills, {});
    assert.equal(check(3, { lvl: 80 }).skills[skill], 1);
    assert.equal(check(2 ** 32).skills[skill], 2);
    const legacy = data.factions.find(f => f.id === 1);
    const old = legacy.skills.find(k => !data.skills[k].exp && data.skills[k].req <= 90);
    assert.ok(old);
    assert.deepEqual(check(1, { fac: 1, facKey: legacy.key, skills: { [old]: 1, [skill]: 1 } }).skills, { [old]: 1 });
  }
});
