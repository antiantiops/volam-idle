"use strict";

const { test, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const SK = require("./thang-su-kien");

const FEB = Date.parse("2027-02-15T12:00:00+07:00");
const hero = (item) => ({ lvl: 50, gold: 0, bag: [{ k: item, n: 3 }], duCho: () => true });
const febOn = () => SK.cf({ baoLiXi: { bat: true } });
afterEach(() => SK.cf({ baoLiXi: { bat: false } }));

test("February firecracker upgrades gate by VN February and preserve hero", () => {
  febOn();
  assert.equal(SK.dang("feb", Date.parse("2027-02-01T00:00:00+07:00")), true);
  assert.equal(SK.dang("feb", Date.parse("2027-03-01T00:00:00+07:00")), false);
  assert.equal(SK.dang("feb", Date.parse("2027-01-31T23:59:59+07:00")), false);
  for (const [recipe, input, output] of [["febNangPhaoTrung", "ms:1351", "ms:1352"], ["febNangPhaoDai", "ms:1352", "ms:1353"]]) {
    const h = hero(input);
    const before = { ...h, bag: h.bag.map((item) => ({ ...item })) };
    const result = SK.che(h, recipe, FEB, () => 0.49999);
    assert.equal(result.ok, true);
    assert.deepEqual(result.consume, [{ k: input, n: 3 }]);
    assert.deepEqual(result.award, [{ k: output, n: 1 }]);
    assert.equal(result.goldDelta, 0);
    assert.equal(result.minFreeSlots, 10);
    assert.deepEqual(h, before);
  }
});

test("February gate does not enable milestones; April recipe does not draw RNG", () => {
  febOn();
  assert.equal(SK.moc(hero("ms:1351"), "feb", 1, FEB, () => 0).ok, false);
  SK.cf({ aprilVer5: { bat: true } });
  let draws = 0;
  const aprilHero = { lvl: 50, gold: 0, bag: ["ms:1735", "ms:1736", "ms:1737", "ms:1738"].map((k) => ({ k, n: 1 })), duCho: () => true };
  const result = SK.che(aprilHero, "aprilGhepCo", Date.parse("2027-04-15T12:00:00+07:00"), () => { draws++; return 0; });
  assert.equal(result.ok, true);
  assert.equal(draws, 0);
});

test("50% roll boundary fails transactionally; March expiry blocks crafting", () => {
  febOn();
  const h = hero("ms:1351");
  const failed = SK.che(h, "febNangPhaoTrung", FEB, () => 0.5);
  assert.equal(failed.ok, true);
  assert.equal(failed.craftFailed, true);
  assert.deepEqual(failed.award, []);
  assert.deepEqual(failed.consume, [{ k: "ms:1351", n: 3 }]);
  assert.equal(SK.che(hero("ms:1351"), "febNangPhaoTrung", FEB, () => 1).ok, false);
  const expired = hero("ms:1351");
  expired.bag[0].het = Date.parse("2027-03-01T00:00:00+07:00");
  assert.equal(SK.che(expired, "febNangPhaoTrung", Date.parse("2027-03-01T00:00:00+07:00"), () => 0).ok, false);
});
