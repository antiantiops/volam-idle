const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

test('Ba Lăng: mở chiêu EXP cấp 90 đúng phái, giữ đẳng cấp và độ luyện', (t) => {
  const file = path.resolve(__dirname, '../assets/web/skill/skills.json');
  const read = fs.readFileSync;
  const data = JSON.parse(read(file, 'utf8'));
  const factions = [3, 4, 0, 1].map((series, i) => {
    const id = 11 + i, skill = id + 9000, max = i % 2 ? 20 : 27;
    data.skills[skill] = {
      id: skill, req: 80, exp: 1, max, target: { enemy: 1 },
      lv: { skill_skillexp_v: Array.from({ length: max }, () => [100000]) },
    };
    return { id, key: `demo${id}`, series, camp: 3, nhap: 1, skills: [skill], books: { 90: [skill] } };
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

  const { buildThiDau } = require('../may-chu/lien-dau-build');
  const chr = require('../assets/data/char.json');
  const main = read(path.resolve(__dirname, "../src/game/main.js"), "utf8");
  const start = main.indexOf('const baLangLuyenKy = {}');
  const end = main.indexOf('const skillDb = noiCapChieu', start);
  assert.ok(start >= 0 && end > start, 'Thiếu đoạn nạp ngưỡng Ba Lăng');
  const thresholds = Function('skills', main.slice(start, end) + ';return baLangLuyenKy;')(data);

  for (const { id: fac, key: facKey, skills: [id] } of factions) {
    const max = data.skills[id].max;
    const hero = {
      name: 'Test', sex: 'm', attr: {}, series: factions.find(f => f.id === fac).series,
      fac, facKey, skills: { [id]: max }, books: [id], lvl: 90,
    };
    assert.equal(buildThiDau(hero, chr, data).skills[id], max, facKey);
    assert.throws(() => buildThiDau({ ...hero, lvl: 89 }, chr, data), /skill clamped/, facKey);
    assert.throws(() => buildThiDau({ ...hero, books: [] }, chr, data), `Missing book: ${facKey}`);

    hero.facKey = 'other';
    DO.hamChieu(hero);
    assert.equal(hero.skills[id], undefined, facKey);

    assert.equal(thresholds[id].length, max, facKey);
    assert.deepEqual(thresholds[id], Array(max).fill(100000), facKey);
    const h = { fac, facKey, lvl: 89, skills: {}, books: [], luyen: {} };
    DO.chuan(h);
    assert.equal(h.skills[id] ?? 0, 0, facKey);
    assert.deepEqual(h.books, [], facKey);

    h.lvl = 90;
    DO.chuan(h);
    assert.equal(h.skills[id], 1, facKey);
    assert.deepEqual(h.books, [id], facKey);
    assert.equal(DO.laLuyen(id), true, facKey);
    assert.equal(DO.diemDaDung(h), 0, facKey);

    DO.luyenDon(h, [[id, 150]], 53);
    assert.equal(h.luyen[id] ?? 0, 0, facKey);
    h.luyen[id] = 99999;
    DO.luyenDon(h, [[id, 150]], 242);
    assert.equal(h.skills[id], 2, facKey);

    h.skills[id] = max - 1;
    h.luyen[id] = 99999;
    DO.luyenDon(h, [[id, 150]], 242);
    assert.equal(h.skills[id], max, facKey);
    assert.equal(h.luyen[id] ?? 0, 0, facKey);

    h.skills[id] = 4;
    h.luyen[id] = 7;
    DO.chuan(h);
    assert.equal(h.skills[id], 4, facKey);
    assert.equal(h.luyen[id], 7, facKey);
    assert.deepEqual(h.books, [id], facKey);
    assert.equal(DO.diemDaDung(h), 0, facKey);

    h.facKey = 'other';
    DO.chuan(h);
    assert.equal(h.skills[id], undefined, facKey);
    assert.equal(h.luyen[id], undefined, facKey);
    assert.deepEqual(h.books, [], facKey);
  }
});
