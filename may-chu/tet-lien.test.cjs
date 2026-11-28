"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const SK = require("./thang-su-kien");

SK.cf({ bat: true });
const jan = Date.UTC(2027, 0, 15), feb = Date.UTC(2027, 0, 31, 17);
const hero = { lvl: 50, gold: 9999, duCho: () => true,
  bag: ["tetPhuc", "tetLoc", "tetTho", "tetBanhThuong"].map((k) => ({ k, n: 1 })),
  thangSuKien: { tet: { 2027: { treoLien: 99, specialUsed: 12 } } } };
const treo = (h, now = jan, rng = () => 0.999) => SK.che(h, "tetTreoLien", now, rng);

test("Treo liễn: thưởng lượt 100, đếm lượt 101, giữ dữ liệu bánh và sang năm đếm lại", () => {
  const a = treo(hero);
  assert.deepEqual(a.award, [{ k: "ms:124", n: 1 }]);
  assert.equal(a.goldDelta, -9999);
  assert.equal(a.consume.length, 3);
  assert.equal(SK.tomTat(hero, jan).tet.treoLien, 99);
  const h = { ...hero, thangSuKien: a.nextEventState };
  const b = treo(h, jan, () => assert.fail("không gieo sau lượt 100"));
  assert.deepEqual(b.award, []);
  assert.equal(SK.tomTat({ thangSuKien: b.nextEventState }, jan).tet.treoLien, 101);
  const cake = SK.dung(h, "tetBanhThuong", jan, () => 0);
  assert.equal(cake.nextEventState.tet[2027].treoLien, 100);
  assert.equal(cake.nextEventState.tet[2027].specialUsed, 12);
  assert.equal(treo(h, Date.UTC(2028, 0, 15)).treoLien, 1);
});

test("Từ chối thiếu cấp, tiền, nguyên liệu còn hạn hoặc ngoài tháng 1", () => {
  for (const h of [{ ...hero, lvl: 49 }, { ...hero, gold: 9998 }, { ...hero, bag: [] },
    { ...hero, bag: hero.bag.map((it) => ({ ...it, het: jan })) }]) assert.equal(treo(h).ok, false);
  assert.equal(treo(hero, feb).ok, false);
});
