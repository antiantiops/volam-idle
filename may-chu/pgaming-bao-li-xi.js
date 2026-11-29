"use strict";

// 1ClickFull thang 2 Bao Li Xi reward selection & mob drop eligibility
// Sources:
//   Reward: script/vng_event/eventpgaming/thang2/baolixi.lua (lines 8-10)
//     {6,1,1351,1,0,0} Phao Tieu (60)
//     {6,1,1352,1,0,0} Phao Trung (30)
//     {6,1,1353,1,0,0} Phao Dai (10)
//   Drop: ActivitySys 2002 config rules 12/19/20; npcfunlib.lua:77-91,221-229
// ponytail: pure selector & drop predicate only; caller supplies trusted native droprate bracket (not displayed mob level); wire item keys, expiry, runtime hookup, NPC, config when ported.

const VN_OFFSET_MS = 7 * 3600 * 1000;
const BAC_ROI_CHUNG = new Set([10, 20, 30, 40, 50, 60, 70, 80]);
const MAP_BAC_90 = new Set([225, 226, 227, 224, 340, 75, 322, 321, 144, 124, 93]);
const ROI_ROLL_MAX = 1000000;
const ROI_CUTOFF = 20000;

function chonQuaBaoLiXi(roll) {
  if (!Number.isInteger(roll) || roll < 1 || roll > 100) {
    throw new RangeError("roll must be an integer in 1..100");
  }
  if (roll <= 60) return 1351;
  if (roll <= 90) return 1352;
  return 1353;
}

function roiBaoLiXi(thamSo, roll) {
  if (!thamSo || typeof thamSo !== "object" || Array.isArray(thamSo)) return false;
  const { bat, now, cap, bacRoi, map, quaiThuong } = thamSo;
  if (bat !== true || quaiThuong !== true) return false;
  if (typeof now !== "number" || !Number.isFinite(now)) return false;
  if (new Date(now + VN_OFFSET_MS).getUTCMonth() !== 1) return false;
  if (!Number.isInteger(cap) || cap < 50) return false;
  if (!Number.isInteger(map) || map < 1) return false;
  if (bacRoi === 90) {
    if (!MAP_BAC_90.has(map)) return false;
  } else if (!BAC_ROI_CHUNG.has(bacRoi)) {
    return false;
  }
  if (!Number.isInteger(roll) || roll < 1 || roll > ROI_ROLL_MAX) return false;
  return roll <= ROI_CUTOFF;
}

chonQuaBaoLiXi.roiBaoLiXi = roiBaoLiXi;
module.exports = chonQuaBaoLiXi;

if (require.main === module) {
  const assert = require("node:assert/strict");
  const counts = { 1351: 0, 1352: 0, 1353: 0 };

  for (let roll = 1; roll <= 100; roll++) {
    const id = chonQuaBaoLiXi(roll);
    const expected = roll <= 60 ? 1351 : roll <= 90 ? 1352 : 1353;
    assert.equal(id, expected);
    counts[id] += 1;
  }

  assert.deepEqual(counts, { 1351: 60, 1352: 30, 1353: 10 });

  for (const bad of [0, -1, 101, 1.5, NaN, Infinity, -Infinity, "50", null, undefined, {}]) {
    assert.throws(() => chonQuaBaoLiXi(bad), RangeError);
  }

  console.log("OK: pgaming-bao-li-xi self-check passed (100 outcomes + invalid rolls)");

  assert.equal(typeof module.exports, "function");
  assert.equal(typeof module.exports.roiBaoLiXi, "function");

  const febNow = Date.UTC(2026, 0, 31, 17, 0, 0, 0);
  const base = { bat: true, now: febNow, cap: 50, bacRoi: 10, map: 53, quaiThuong: true };

  // 2% RNG cutoff (1..20000 of 1..1000000)
  assert.equal(roiBaoLiXi(base, 1), true);
  assert.equal(roiBaoLiXi(base, 20000), true);
  assert.equal(roiBaoLiXi(base, 20001), false);
  assert.equal(roiBaoLiXi(base, 1000000), false);

  // VN (UTC+7) February boundaries (regular + leap year)
  assert.equal(roiBaoLiXi({ ...base, now: Date.UTC(2026, 0, 31, 16, 59, 59, 999) }, 1), false);
  assert.equal(roiBaoLiXi({ ...base, now: Date.UTC(2026, 0, 31, 17, 0, 0, 0) }, 1), true);
  assert.equal(roiBaoLiXi({ ...base, now: Date.UTC(2026, 1, 28, 16, 59, 59, 999) }, 1), true);
  assert.equal(roiBaoLiXi({ ...base, now: Date.UTC(2026, 1, 28, 17, 0, 0, 0) }, 1), false);
  assert.equal(roiBaoLiXi({ ...base, now: Date.UTC(2024, 1, 29, 16, 59, 59, 999) }, 1), true);
  assert.equal(roiBaoLiXi({ ...base, now: Date.UTC(2024, 1, 29, 17, 0, 0, 0) }, 1), false);

  // Player level cap 49 vs 50
  assert.equal(roiBaoLiXi({ ...base, cap: 49 }, 1), false);
  assert.equal(roiBaoLiXi({ ...base, cap: 50 }, 1), true);
  assert.equal(roiBaoLiXi({ ...base, cap: 150 }, 1), true);

  // Strict opt-in
  for (const badBat of [false, 0, 1, "true", null, undefined, {}]) {
    assert.equal(roiBaoLiXi({ ...base, bat: badBat }, 1), false);
  }

  // General brackets 10..80 on any positive integer map
  for (const bacRoi of [10, 20, 30, 40, 50, 60, 70, 80]) {
    assert.equal(roiBaoLiXi({ ...base, bacRoi, map: 1 }, 1), true);
    assert.equal(roiBaoLiXi({ ...base, bacRoi, map: 999 }, 1), true);
  }

  // Bracket 90 allow/deny maps
  const allow90 = [225, 226, 227, 224, 340, 75, 322, 321, 144, 124, 93];
  for (const map of allow90) {
    assert.equal(roiBaoLiXi({ ...base, bacRoi: 90, map }, 1), true);
  }
  for (const map of [1, 53, 74, 76, 92, 94, 123, 143, 228, 320, 341, 999]) {
    assert.equal(roiBaoLiXi({ ...base, bacRoi: 90, map }, 1), false);
  }

  // Non-normal mobs
  for (const badQuai of [false, 0, 1, "true", null, undefined]) {
    assert.equal(roiBaoLiXi({ ...base, quaiThuong: badQuai }, 1), false);
  }

  // Invalid values
  for (const badArg of [null, undefined, false, true, 123, "ok", []]) {
    assert.equal(roiBaoLiXi(badArg, 1), false);
  }
  for (const badNow of [NaN, Infinity, -Infinity, "2026-02-15T00:00:00Z", String(febNow), new Date(febNow), null, undefined, true, 1e16]) {
    assert.equal(roiBaoLiXi({ ...base, now: badNow }, 1), false);
  }
  for (const badCap of [0, -50, 50.5, NaN, Infinity, -Infinity, "50", null, undefined, true]) {
    assert.equal(roiBaoLiXi({ ...base, cap: badCap }, 1), false);
  }
  for (const badBac of [0, 5, 15, 85, 91, 100, -10, 90.5, "90", "10", NaN, Infinity, null, undefined, true]) {
    assert.equal(roiBaoLiXi({ ...base, bacRoi: badBac, map: 225 }, 1), false);
  }
  for (const badMap of [0, -1, 1.5, NaN, Infinity, -Infinity, "225", "1", null, undefined, true]) {
    assert.equal(roiBaoLiXi({ ...base, bacRoi: 10, map: badMap }, 1), false);
    assert.equal(roiBaoLiXi({ ...base, bacRoi: 90, map: badMap }, 1), false);
  }
  for (const badRoll of [0, -1, 1000001, 1.5, 20000.5, NaN, Infinity, -Infinity, "1", "20000", null, undefined, true, false, {}]) {
    assert.equal(roiBaoLiXi(base, badRoll), false);
  }

  console.log("OK: pgaming-bao-li-xi roiBaoLiXi self-check passed");
}
