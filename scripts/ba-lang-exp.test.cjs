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
  const books120 = [9111, 9112];
  const demo = factions[0];
  for (const id of books120) {
    assert.equal(data.skills[id], undefined);
    data.skills[id] = { ...data.skills[demo.skills[0]], id, req: 120, name: `Demo ${id}` };
    demo.skills.push(id);
  }
  demo.books[120] = books120;
  const shopFile = path.resolve(__dirname, '../assets/data/ky-tran-cac.json');
  const shop = JSON.parse(read(shopFile, 'utf8'));
  const direct = [90, 150, 180];
  for (const tier of direct) {
    const id = tier === 90 ? demo.skills[0] : 9200 + tier, k = `ms:test-${tier}`;
    if (tier !== 90) {
      assert.equal(data.skills[id], undefined);
      data.skills[id] = { ...data.skills[demo.skills[0]], id, req: tier };
      demo.books[tier] = [id];
      demo.skills.push(id);
    }
    shop.items[k] = { ...shop.items['ms:42'], dung: { loai: 'sach', chieu: id, phai: 11, cap: tier - 10, lv: 20 } };
    shop.the.find(t => t.n === 'Bí Kíp').hang.push({ k, gia: 25 });
  }
  data.factions.push(...factions);
  const mock = t.mock.method(fs, 'readFileSync', (name, ...args) =>
    name === file ? JSON.stringify(data) : name === shopFile ? JSON.stringify(shop) : read(name, ...args));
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
    assert.deepEqual(h.skills, {}, facKey);
    assert.deepEqual(h.books, [], facKey);

    h.skills[id] = max;
    DO.chuan(h);
    assert.deepEqual(h.skills, {}, facKey);
    assert.deepEqual(h.books, [], facKey);

    h.books = [id];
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

  DO.baiNay('test', 53);
  for (const tier of direct) {
    const [id] = demo.books[tier];
    const h = { fac: 11, facKey: demo.key, lvl: tier - 1, xu: 50, skills: {}, books: [] };
    DO.chuan(h);
    DO.lam(h, { act: 'muaKtc', k: `ms:test-${tier}`, n: 2 }, 'test');
    const learn = () => DO.lam(h, { act: 'dung', u: h.bag[0].u }, 'test');
    assert.throws(learn, { code: 400 });
    assert.equal(h.bag[0].n, 2);
    h.lvl = tier;
    DO.chuan(h);
    assert.deepEqual(h.skills, {});
    h.facKey = 'other';
    assert.throws(learn, { code: 400 });
    h.facKey = demo.key;
    assert.equal(learn().kn, 1);
    assert.throws(learn, { code: 400 });
    assert.equal(h.bag[0].n, 1);
    DO.chuan(h);
    assert.deepEqual(h.books, [id]);
    assert.deepEqual(h.skills, { [id]: 1 });
  }
  const hero = { fac: 11, facKey: 'demo11', series: demo.series, lvl: 119, xu: 450, skills: {}, books: [] };
  DO.chuan(hero);
  DO.lam(hero, { act: 'muaKtc', k: 'ms:1125', n: 2 }, 'test');
  assert.equal(hero.xu, 150);
  const use = (choice = {}) => DO.lam(hero, { act: 'dung', u: hero.bag[0].u, ...choice }, 'test');
  const [first, second] = books120;
  const purchased = structuredClone(hero.bag);
  assert.throws(() => use({ chon: first }), { code: 400 });
  assert.deepEqual(hero.bag, purchased);
  assert.deepEqual(hero.books, []);
  assert.deepEqual(hero.skills, {});

  hero.lvl = 120;
  DO.chuan(hero);
  assert.deepEqual(hero.books, []);
  assert.deepEqual(hero.skills, {});
  assert.deepEqual(use().chon.map(([id]) => id), books120);
  assert.deepEqual(hero.bag, purchased);
  assert.throws(() => use({ chon: demo.skills[0] }), { code: 400 });
  assert.deepEqual(hero.bag, purchased);
  assert.deepEqual(hero.books, []);
  assert.deepEqual(hero.skills, {});

  use({ chon: second });
  assert.equal(hero.bag.reduce((n, it) => n + it.n, 0), 1);
  assert.deepEqual(hero.books, [second]);
  assert.deepEqual(hero.skills, { [second]: 1 });
  const remaining = structuredClone(hero.bag);
  assert.throws(() => use({ chon: second }), { code: 400 });
  assert.deepEqual(hero.bag, remaining);
  assert.deepEqual(hero.books, [second]);
  assert.deepEqual(hero.skills, { [second]: 1 });
  const reloaded = JSON.parse(JSON.stringify(hero));
  DO.chuan(reloaded);
  assert.deepEqual(reloaded.books, [second]);
  assert.deepEqual(reloaded.skills, { [second]: 1 });
});
