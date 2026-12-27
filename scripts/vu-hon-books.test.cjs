const test = require('node:test');
const assert = require('node:assert/strict');
const d = require('../may-chu/do.js');

test('KTC 150/180: Vũ Hồn Đường học và nâng chiêu bằng sách', () => {
  const key = 'qa|0';
  d.NOI.BAI_NAY.set(key, 53);
  const h = { fac: 11, facKey: 'wuhuntang', lvl: 180, xu: 1710, skills: {}, books: [], bag: [] };
  d.chuan(h);
  for (const [id, base] of [[1985, 61500], [1969, 61500], [1986, 61800]]) {
    for (const n of [0, 1]) {
      if (id === 1986 && n === 1) {
        h.skills[1986] = 19;
        h.skills[1987] = 20;
        d.hamChieu(h);
        assert.equal(h.skills[1986], 1);
        assert.ok(!Object.hasOwn(h.skills, 1987));
      }
      d.lam(h, { act: 'muaKtc', k: 'ms:' + (base + n), n: 1 }, key);
      d.chuan(h);
      const u = h.bag[0].u;
      const { chon } = d.lam(h, { act: 'dung', u }, key);
      assert.ok(chon.some(([skillId]) => skillId === id), `Thiếu ${id}: ${JSON.stringify(chon)}`);
      const bag = structuredClone(h.bag);
      assert.throws(() => d.lam(h, { act: 'dung', u, chon: 1987 }, key));
      assert.deepEqual(h.bag, bag);
      d.lam(h, { act: 'dung', u, chon: id }, key);
      d.chuan(h);
      d.hamChieu(h);
      assert.equal(h.bag.length, 0);
      assert.equal(h.skills[id], n ? 20 : 1);
    }
  }
  assert.equal(h.xu, 0);
});
