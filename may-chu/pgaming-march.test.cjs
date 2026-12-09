"use strict";

const { test, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { roiCanhHoa } = require("./pgaming-march");
const SK = require("./thang-su-kien");

const MAR_MID = Date.parse("2027-03-15T12:00:00+07:00");
const APR_1 = Date.parse("2027-04-01T00:00:00+07:00");
const MAR_START = Date.parse("2027-03-01T00:00:00+07:00");
const FUTURE = APR_1;
const PAST = MAR_START - 1000;

const hero = (extra = {}) => ({ lvl: 50, gold: 1000000, bag: [], duCho: () => true, ...extra });
const petals = (k, n, het) => [{ k, n, het }];
const marchOn = () => SK.cf({ marchVer5: { bat: true } });
afterEach(() => SK.cf({ marchVer5: { bat: false } }));

test("roiCanhHoa: gating, March window, drop rate", () => {
  const base = { bat: true, dropBat: true, capTruoc: 50, zone: 1, bacRoi: 10, now: MAR_MID };
  const ids = (r, rnd = () => 0) => roiCanhHoa(r, rnd).map((x) => x.k);
  assert.deepEqual(ids({ ...base }), ["marchCanhHong", "marchCanhCuc"]);
  assert.deepEqual(ids({ ...base }, () => 0.015), ["marchCanhCuc"]);
  assert.deepEqual(ids({ ...base }, () => 0.5), []);
  assert.deepEqual(ids({ ...base, dropBat: false }), []);
  assert.deepEqual(ids({ ...base, capTruoc: 49 }), []);
  assert.deepEqual(ids({ ...base, now: APR_1 }), []);
  assert.deepEqual(ids({ ...base, now: MAR_START - 1 }), []);
  assert.equal(roiCanhHoa({ ...base }, () => 0)[0].het, APR_1);
});

test("che: 10 petals craft rose 300k and chrysanthemum 50k; expired petals rejected", () => {
  marchOn();
  const rose = SK.che(hero({ gold: 300000, bag: petals("marchCanhHong", 10, FUTURE) }), "marchGoiHong", MAR_MID, () => 0);
  assert.equal(rose.ok, true);
  assert.equal(rose.goldDelta, -300000);
  assert.equal(rose.award[0].k, "marchBoHong");
  const cuc = SK.che(hero({ gold: 50000, bag: petals("marchCanhCuc", 10, FUTURE) }), "marchGoiCuc", MAR_MID, () => 0);
  assert.equal(cuc.ok, true);
  assert.equal(cuc.goldDelta, -50000);
  assert.equal(cuc.award[0].k, "marchBoCuc");
  assert.equal(SK.che(hero({ gold: 300000, bag: petals("marchCanhHong", 10, PAST) }), "marchGoiHong", MAR_MID, () => 0).ok, false);
  assert.equal(SK.che(hero({ gold: 50000, bag: petals("marchCanhCuc", 10, PAST) }), "marchGoiCuc", MAR_MID, () => 0).ok, false);
});

test("dung: direct use grants EXP with separate Hong/Cuc counters", () => {
  marchOn();
  // First-use hero: no thangSuKien.march yet; dung() must lazily init it without mutating input.
  const h = hero({ bag: [{ k: "marchBoHong", n: 1 }] });
  const r1 = SK.dung(h, "marchBoHong", MAR_MID, () => 0);
  assert.equal(r1.ok, true);
  assert.equal(r1.expDelta, 5000000);
  assert.equal(r1.specialUsed, 1);
  assert.equal(r1.nextEventState.march["2027"].specialUsed, 1);
  assert.equal(h.thangSuKien, undefined);
  h.thangSuKien = r1.nextEventState;
  h.bag = [{ k: "marchBoCuc", n: 1 }];
  const r2 = SK.dung(h, "marchBoCuc", MAR_MID, () => 0);
  assert.equal(r2.ok, true);
  assert.equal(r2.expDelta, 2000000);
  assert.equal(r2.nextEventState.march["2027"].specialUsed, 1);
  assert.equal(r2.nextEventState.march["2027"].usedByItem.marchBoCuc, 1);
});

test("dung: March bonus rolls use absolute percentages with an EXP-only outcome", () => {
  marchOn();
  for (const [k, edge, last, exp] of [["marchBoCuc", 0.5, "ms:147:3", 2e6], ["marchBoHong", 0.5062, "qk:240", 5e6]]) {
    const h = hero({ bag: [{ k, n: 1 }] });
    const miss = SK.dung(h, k, MAR_MID, () => edge);
    assert.equal(miss.ok, true);
    assert.deepEqual(miss.award, []);
    assert.deepEqual(miss.consume, [{ k, n: 1 }]);
    assert.equal(miss.expDelta, exp);
    assert.equal(SK.dung(h, k, MAR_MID, () => edge - 1e-7).award[0].k, last);
  }
});

test("moc: threshold, replay blocked, year separation, Tet/Noel preserved", () => {
  marchOn();
  const ev = { march: { 2027: { specialUsed: 1000 } }, tet: { 2027: { specialUsed: 7 } }, noel: { 2027: { specialUsed: 3 } } };
  assert.equal(SK.moc(hero({ thangSuKien: { march: { 2027: { specialUsed: 999 } } } }), "march", 1, MAR_MID, () => 0).ok, false);
  const h = hero({ thangSuKien: ev });
  const m1 = SK.moc(h, "march", 1, MAR_MID, () => 0);
  assert.equal(m1.ok, true);
  assert.equal(m1.goldDelta, 1000000);
  assert.equal(m1.expDelta, 10000000);
  h.thangSuKien = m1.nextEventState;
  assert.equal(SK.moc(h, "march", 1, MAR_MID, () => 0).ok, false);
  assert.equal(h.thangSuKien.tet["2027"].specialUsed, 7);
  assert.equal(h.thangSuKien.noel["2027"].specialUsed, 3);
  assert.equal(SK.moc(h, "march", 1, Date.parse("2028-03-15T12:00:00+07:00"), () => 0).ok, false);
});

test("rollback: flag off disables March dung, moc, and dang", () => {
  marchOn();
  const h = hero({ bag: [{ k: "marchBoCuc", n: 1 }], thangSuKien: { march: { 2027: { specialUsed: 1000 } } } });
  SK.cf({ marchVer5: { bat: false } });
  assert.equal(SK.dang("march", MAR_MID), false);
  assert.equal(SK.dung(h, "marchBoCuc", MAR_MID, () => 0).ok, false);
  assert.equal(SK.moc(h, "march", 1, MAR_MID, () => 0).ok, false);
});
