"use strict";

const { test, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const SK = require("./thang-su-kien");

const APR_1 = Date.parse("2027-04-01T00:00:00+07:00");
const APR_MID = Date.parse("2027-04-15T12:00:00+07:00");
const hero = (extra = {}) => ({ lvl: 50, gold: 1_000_000, bag: [], duCho: () => true, ...extra });
const aprilOn = () => SK.cf({ aprilVer5: { bat: true } });
afterEach(() => SK.cf({ aprilVer5: { bat: false } }));

test("April: uses Vietnam-local April boundaries, not UTC month", () => {
  aprilOn();
  assert.equal(SK.dang("april", APR_1 - 1), false);
  assert.equal(SK.dang("april", APR_1), true);
  assert.equal(SK.dang("april", Date.parse("2027-05-01T00:00:00+07:00")), false);
});

test("April: four-part recipe consumes inputs and creates ms:1739", () => {
  aprilOn();
  const parts = ["ms:1735", "ms:1736", "ms:1737", "ms:1738"];
  const h = hero({ bag: parts.map((k) => ({ k, n: 1 })) });
  const r = SK.che(h, "aprilGhepCo", APR_MID, () => 0);
  assert.equal(r.ok, true);
  assert.deepEqual(r.consume, parts.map((k) => ({ k, n: 1 })));
  assert.deepEqual(r.award, [{ k: "ms:1739", n: 1 }]);
});

test("April: use grants EXP and reward; special use capped at 2000", () => {
  aprilOn();
  const h = hero({ bag: [{ k: "ms:1739", n: 1 }] });
  const used = SK.dung(h, "ms:1739", APR_MID, () => 0.9999999);
  assert.equal(used.ok, true);
  assert.equal(used.expDelta, 5_000_000);
  assert.equal(used.consume[0].k, "ms:1739");
  assert.equal(used.nextEventState.april["2027"].specialUsed, 1);
  const capped = SK.dung(hero({ bag: [{ k: "ms:1739", n: 1 }], thangSuKien: { april: { 2027: { specialUsed: 2000 } } } }), "ms:1739", APR_MID, () => 0);
  assert.equal(capped.ok, false);
});

test("April: milestone cannot be claimed twice; next year resets and March state stays", () => {
  aprilOn();
  const h = hero({ thangSuKien: { april: { 2027: { specialUsed: 1000 } }, march: { 2027: { specialUsed: 12 } } } });
  const first = SK.moc(h, "april", 1, APR_MID, () => 0);
  assert.equal(first.ok, true);
  h.thangSuKien = first.nextEventState;
  assert.equal(SK.moc(h, "april", 1, APR_MID, () => 0).ok, false);
  assert.equal(SK.moc(h, "april", 1, Date.parse("2028-04-15T12:00:00+07:00"), () => 0).ok, false);
  assert.equal(h.thangSuKien.march["2027"].specialUsed, 12);
});
