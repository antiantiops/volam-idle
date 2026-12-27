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
  const tiers = [10, 20, 30, 40, 50, 60, 70, 90, 120, 150, 180];
  for (const faction of factions) {
    for (const tier of tiers) {
      const k = 100000 + faction.id * 1000 + tier;
      assert.equal(data.skills[k], undefined);
      data.skills[k] = { ...data.skills[faction.skills[0]], id: k, req: Math.max(10, tier - 10), max: 20, lv: {} };
      faction.skills.push(k);
      faction.tiers[tier] = [k];
    }
  }
  data.factions.push(...factions);
  rules.datLuyen(data.skills, data.factions);
  assert.equal(rules.mocCua(20), 10);
  const mock = t.mock.method(fs, 'readFileSync', (name, ...args) =>
    name === file ? JSON.stringify(data) : read(name, ...args));
  let DO;
  try {
    DO = require('../may-chu/do.js');
  } finally {
    mock.mock.restore();
  }

  for (const { id, key, skills: [skill], tiers: byTier } of factions) {
    for (const tier of tiers) {
      const [k] = byTier[tier];
      const s = data.skills[k];
      for (const lvl of [tier - 1, tier]) for (const skMin of [{}, { [k]: 1 }]) {
        const hero = { lvl, fac: id, facKey: key, skills: { [k]: 1 }, skMin };
        const context = `fac=${id} tier=${tier} lvl=${lvl}`;
        const cap = rules.capChieu(hero, s, k);
        if (lvl < tier) assert.equal(cap, 0, context);
        else assert.ok(cap >= 1, context);
        DO.hamChieu(hero);
        assert.deepEqual(hero.skills, lvl < tier ? {} : { [k]: 1 }, context);
      }
    }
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
