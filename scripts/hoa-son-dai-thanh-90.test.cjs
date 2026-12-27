const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const load = createRequire(`${process.cwd()}/scripts/hoa-son-dai-thanh-90.test.cjs`);
const { lam, chuan, diemDaDung } = load('../may-chu/do.js');
const { factions } = load('../assets/web/skill/skills.json');

const make = (fields = {}) => ({
  fac: 10, facKey: 'huashan', lvl: 90, skills: { 1364: 1, 1382: 19 }, books: [],
  luyen: { 1364: 123, 1382: 456 }, bag: [{ k: 'ms:2424', u: 1, n: 1 }], ...fields,
});
const use = (h, chon) => lam(h, { act: 'dung', u: 1, chon }, 'qa|0');
const rejected = (h, chon) => {
  const before = structuredClone(h);
  assert.throws(() => use(h, chon), /đạt đến cấp cao nhất hoặc vẫn chưa học/);
  assert.deepEqual(h, before);
};

for (const id of [1364, 1382]) {
  const h = make();
  const other = id === 1364 ? 1382 : 1364;
  const otherLevel = h.skills[other];
  const spent = diemDaDung(h);
  assert.deepEqual(use(h).chon.map(([i, , rank]) => [i, rank]), [[1364, 1], [1382, 19]]);
  assert.equal(h.bag.length, 1);
  rejected(h, 1363);
  assert.match(use(h, id).msg, /lên đẳng cấp 20/);
  chuan(h);
  assert.equal(h.skills[id], 20);
  assert.equal(h.skills[other], otherLevel);
  assert.equal(h.luyen[id], 0);
  assert.equal(h.bag.length, 0);
  assert.equal(diemDaDung(h), spent);
}
rejected(make({ lvl: 89 }));
rejected(make({ facKey: 'other' }));
rejected(make({ skills: { 1364: 0, 1382: 20 }, books: [1364, 1382] }));
assert.deepEqual(use(make({ skills: { 1364: 20, 1382: 1 } })).chon.map(([id]) => id), [1382]);

assert.deepEqual(factions.map((f) => f.id).sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 11]);
rejected(make({ fac: 11, facKey: 'wuhuntang', skills: { 1972: 1 }, books: [] }));

const legacy = factions.filter((f) => f.id < 10);
assert.equal(legacy.length, 10);
for (const f of legacy) {
  const ids = f.books[90];
  const h = make({ fac: f.id, facKey: f.key, books: ids, skills: Object.fromEntries(ids.map((id) => [id, 1])) });
  assert.deepEqual(use(h).chon.map(([id]) => id), ids);
  assert.equal(h.bag.length, 1);
  use(h, ids[0]);
  chuan(h);
  assert.equal(h.skills[ids[0]], 20);
  assert.equal(h.bag.length, 0);
}
console.log('dai-thanh-90: Hoa Son and 10 legacy factions passed');
