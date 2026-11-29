"use strict";

const { test, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const SK = require("./thang-su-kien");

const FEB = Date.parse("2027-02-15T12:00:00+07:00");
const MARCH_1 = Date.parse("2027-03-01T00:00:00+07:00");
const hero = (item) => ({ lvl: 50, gold: 0, bag: [{ k: item, n: 3 }], duCho: () => true });
const febOn = () => SK.cf({ baoLiXi: { bat: true } });
const slice = (src, from, to) => {
  const a = src.indexOf(from);
  const b = src.indexOf(to, a);
  assert.ok(a >= 0 && b > a, `${from} -> ${to}`);
  return src.slice(a, b);
};
const hetThang = (ts) => {
  const vn = new Date(ts + 7 * 3600000);
  return Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth() + 1, 1) - 7 * 3600000;
};
const makeDoHarness = () => {
  const tskData = JSON.parse(fs.readFileSync(path.join(__dirname, "../src/game/thang-su-kien.json"), "utf8"));
  const doSrc = fs.readFileSync(path.join(__dirname, "do.js"), "utf8");
  const doWriter = slice(doSrc, "function thangSuKien(h, plan,", "const LD_CAM");
  const useBranch = slice(doSrc, '  if (/^ms:135[4-9]$/.test(it.k)) {', '  if (!D) loi(');
  const tskBy = new Map(Object.entries(tskData).map(([k, v]) => [k, { ...v, k }]));
  const BY = { get: (k) => tskBy.get(k) || (typeof k === "string" && k ? { k, n: k } : undefined) };
  const state = { now: FEB, freeSlots: 30, lenCapCalls: 0, failOnPush: 0, pushCount: 0, roll: 1 };
  const FakeDate = class extends Date {
    constructor(...args) { super(...(args.length ? args : [state.now])); }
    static now() { return state.now; }
  };
  const writerFn = vm.runInNewContext(`${doWriter}\nthangSuKien;`, {
    Date: FakeDate,
    Math,
    Object,
    Array,
    Number,
    BY,
    TSK: tskData,
    hetThang,
    oTrongTui: () => state.freeSlots,
    loi: (msg) => { throw new Error(msg); },
    lenCap: () => { state.lenCapCalls++; },
    vaoO: (bag, mon) => {
      state.pushCount++;
      if (state.failOnPush > 0 && state.pushCount >= state.failOnPush) return false;
      bag.push({ ...mon, x: 0, y: 0 });
      return true;
    },
  });
  const usePhao = vm.runInNewContext(`(function usePhao(h, it, x, key) {\n${useBranch}\n})`, {
    Date: FakeDate,
    String,
    Number,
    BY,
    loi: (msg) => { throw new Error(msg); },
    LDA: () => ({ chan: () => false }),
    tkCuaKhoa: () => ({}),
    BAI_NAY: new Map(),
    oCuaKhoa: () => ({}),
    oTrongTui: () => state.freeSlots,
    tenMon: (it) => (BY.get(it.k) || {}).n || it.k,
    thangSuKien: writerFn,
    require: (id) => {
      if (id === "./thang-su-kien") return SK;
      if (id === "node:crypto") {
        return {
          randomInt: (min, max) => {
            assert.equal(min, 1);
            assert.equal(max, 10000001);
            return state.roll;
          },
        };
      }
      throw new Error(`Unexpected require: ${id}`);
    },
  });
  return { state, BY, writerFn, usePhao };
};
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

test("February milestone planner covers 3 tiers, ms:1356 only, claim once, year isolation, cutoff, and pool boundaries", () => {
  const mkHero = (usedByItem, extra = {}) => ({
    lvl: 50,
    gold: 0,
    bag: [],
    duCho: () => true,
    thangSuKien: { feb: { 2027: { specialUsed: 0, claimed: {}, usedByItem } }, ...extra },
  });

  // Gate disabled denies milestone even with 2000 ms:1356
  assert.equal(SK.moc(mkHero({ "ms:1356": 2000 }), "feb", 1, FEB, () => 0).ok, false);
  assert.equal(SK.tomTat(mkHero({ "ms:1356": 2000 }), FEB).feb.active, false);

  febOn();

  // Only ms:1356 counts (specialUsed and other firecrackers ms:1354/1355/1357/1358/1359 do not)
  const wrongItems = {
    lvl: 50,
    gold: 0,
    bag: [],
    duCho: () => true,
    thangSuKien: {
      feb: {
        2027: {
          specialUsed: 2000,
          claimed: {},
          usedByItem: { "ms:1354": 2000, "ms:1355": 2000, "ms:1357": 2000, "ms:1358": 2000, "ms:1359": 2000 },
        },
      },
    },
  };
  assert.equal(SK.tomTat(wrongItems, FEB).feb.specialUsed, 0);
  assert.equal(SK.moc(wrongItems, "feb", 1, FEB, () => 0).ok, false);

  // Threshold cutoffs, EXP (0/20m/50m), gold (1m/2m/5m), and claim-once
  const tiers = [
    [1, 1000, 1000000, 0],
    [2, 1500, 2000000, 20000000],
    [3, 2000, 5000000, 50000000],
  ];
  for (const [tier, threshold, gold, exp] of tiers) {
    assert.equal(SK.moc(mkHero({ "ms:1356": threshold - 1 }), "feb", tier, FEB, () => 0).ok, false);
    const h = mkHero({ "ms:1356": threshold });
    const plan = SK.moc(h, "feb", tier, FEB, () => 0);
    assert.equal(plan.ok, true);
    assert.equal(plan.ver5, true);
    assert.equal(plan.tier, tier);
    assert.equal(plan.threshold, threshold);
    assert.equal(plan.goldDelta, gold);
    assert.equal(plan.expDelta, exp);
    assert.deepEqual(plan.consume, []);
    assert.equal(plan.nextEventState.feb["2027"].claimed[String(tier)], true);
    const repeat = SK.moc({ ...h, thangSuKien: plan.nextEventState }, "feb", tier, FEB, () => 0);
    assert.equal(repeat.ok, false);
  }

  // Old-year isolation and VN February cutoff
  const oldYearOnly = {
    lvl: 50,
    gold: 0,
    bag: [],
    duCho: () => true,
    thangSuKien: { feb: { 2026: { specialUsed: 0, claimed: { 1: true, 2: true, 3: true }, usedByItem: { "ms:1356": 2000 } } } },
  };
  assert.equal(SK.tomTat(oldYearOnly, FEB).feb.specialUsed, 0);
  assert.deepEqual(SK.tomTat(oldYearOnly, FEB).feb.claimed, {});
  assert.equal(SK.moc(oldYearOnly, "feb", 1, FEB, () => 0).ok, false);

  const carriedOver = {
    ...oldYearOnly,
    thangSuKien: {
      feb: {
        2026: { specialUsed: 0, claimed: { 1: true }, usedByItem: { "ms:1356": 2000 } },
        2027: { specialUsed: 0, claimed: {}, usedByItem: { "ms:1356": 1000 } },
      },
    },
  };
  const yr2027 = SK.moc(carriedOver, "feb", 1, FEB, () => 0);
  assert.equal(yr2027.ok, true);
  assert.equal(yr2027.nextEventState.feb["2026"].claimed["1"], true);
  assert.equal(yr2027.nextEventState.feb["2027"].claimed["1"], true);

  const hFull = mkHero({ "ms:1356": 2000 });
  assert.equal(SK.moc(hFull, "feb", 1, Date.parse("2027-01-31T23:59:59+07:00"), () => 0).ok, false);
  assert.equal(SK.moc(hFull, "feb", 1, Date.parse("2027-02-01T00:00:00+07:00"), () => 0).ok, true);
  assert.equal(SK.moc(hFull, "feb", 1, Date.parse("2027-02-28T23:59:59+07:00"), () => 0).ok, true);
  assert.equal(SK.moc(hFull, "feb", 1, MARCH_1, () => 0).ok, false);

  // Absolute pool boundaries & marked expiry (nExpiredTime: 43200 only on ms:71 and ms:1181)
  const poolCases = [
    [1, 0, { k: "ms:71", n: 1, nExpiredTime: 43200 }],
    [1, 0.0999999, { k: "ms:71", n: 1, nExpiredTime: 43200 }],
    [1, 0.1, { k: "ms:122", n: 1 }],
    [1, 0.3999999, { k: "ms:122", n: 1 }],
    [1, 0.4, { k: "ms:147:2", n: 3 }],
    [1, 0.9999999, { k: "ms:147:2", n: 3 }],
    [2, 0.0999999, { k: "ms:71", n: 2, nExpiredTime: 43200 }],
    [2, 0.1, { k: "ms:123", n: 1 }],
    [2, 0.3999999, { k: "ms:123", n: 1 }],
    [2, 0.4, { k: "ms:147:4", n: 3 }],
    [3, 0.3999999, { k: "ms:71", n: 5, nExpiredTime: 43200 }],
    [3, 0.4, { k: "ms:124", n: 3 }],
    [3, 0.6999999, { k: "ms:147:5", n: 3 }],
    [3, 0.7, { k: "ms:1181", n: 1, nExpiredTime: 43200 }],
    [3, 0.7499999, { k: "ms:1181", n: 1, nExpiredTime: 43200 }],
    [3, 0.75, { k: "qk:353", n: 1 }],
    [3, 0.9899999, { k: "horse:51", n: 1 }],
    [3, 0.99, { k: "horse:53", n: 1 }],
    [3, 0.9999999, { k: "horse:53", n: 1 }],
  ];
  for (const [tier, roll, expected] of poolCases) {
    const res = SK.moc(hFull, "feb", tier, FEB, () => roll);
    assert.equal(res.ok, true);
    assert.deepEqual(res.award, [expected]);
  }
  assert.equal(SK.moc(hFull, "feb", 1, FEB, () => 1).ok, false);
});

test("DO.thangSuKien enforces 30-slot guard, expiry/horse handling, and rollback on February milestones", () => {
  const { state, writerFn } = makeDoHarness();
  febOn();
  const baseHero = () => ({
    lvl: 50,
    exp: 100,
    gold: 500,
    uN: 10,
    bag: [],
    thangSuKien: { feb: { 2027: { specialUsed: 0, claimed: {}, usedByItem: { "ms:1356": 2000 } } } },
  });
  const planFor = (h, tier, roll) => SK.moc({ ...h, duCho: () => true }, "feb", tier, FEB, () => roll);

  // 29 free slots denied without mutation
  state.freeSlots = 29;
  const h29 = baseHero();
  const snap29 = structuredClone(h29);
  const planT1Exp = planFor(h29, 1, 0);
  assert.throws(() => writerFn(h29, planT1Exp, FEB), /30 ô trống/);
  assert.deepEqual(h29, snap29);

  // 30 free slots: tier 1 ms:71 gets 43200m expiry, 0 EXP (no lenCap), +1m gold
  state.freeSlots = 30;
  state.lenCapCalls = 0;
  const h30 = baseHero();
  writerFn(h30, planT1Exp, FEB);
  assert.equal(h30.gold, 1000500);
  assert.equal(h30.exp, 100);
  assert.equal(state.lenCapCalls, 0);
  assert.equal(h30.bag.length, 1);
  assert.equal(h30.bag[0].k, "ms:71");
  assert.equal(h30.bag[0].het, FEB + 43200 * 60000);
  assert.equal(h30.thangSuKien.feb["2027"].claimed["1"], true);

  // Tier 2 non-expiring item omits het, grants 20m EXP + lenCap + 2m gold
  const hT2 = baseHero();
  const planT2 = planFor(hT2, 2, 0.1);
  writerFn(hT2, planT2, FEB);
  assert.equal(hT2.gold, 2000500);
  assert.equal(hT2.exp, 20000100);
  assert.equal(state.lenCapCalls, 1);
  assert.equal(hT2.bag[0].k, "ms:123");
  assert.equal(Object.hasOwn(hT2.bag[0], "het"), false);

  // Tier 3 horse creates permanent horse item and grants 50m EXP + 5m gold
  const hHorse = baseHero();
  const planHorse = planFor(hHorse, 3, 0.99);
  writerFn(hHorse, planHorse, FEB);
  assert.equal(hHorse.gold, 5000500);
  assert.equal(hHorse.exp, 50000100);
  assert.equal(hHorse.bag[0].k, "horse:53");
  assert.equal(hHorse.bag[0].vv, 1);
  assert.equal(Object.hasOwn(hHorse.bag[0], "het"), false);

  // Mid-award capacity failure rolls back bag, uN, gold, exp, and keeps claimed unchanged
  state.pushCount = 0;
  state.failOnPush = 2;
  const hFail = baseHero();
  const snapFail = structuredClone(hFail);
  const planT3Multi = planFor(hFail, 3, 0); // 5x ms:71
  assert.throws(() => writerFn(hFail, planT3Multi, FEB), /không đủ chỗ/);
  assert.deepEqual(hFail, snapFail);
});

test("February Phong Phao use handler consumes selected UID, sets mask vs ore expiry, grants no-prize EXP/counter, and denies 9 slots or expired item", () => {
  const { state, BY, usePhao } = makeDoHarness();
  state.freeSlots = 10;
  febOn();

  const sampleRolls = [1, 2, 5, 10, 25, 50, 100, 250, 500];
  for (let r = 1000; r <= 100000; r += 1000) sampleRolls.push(r);
  for (let r = 105000; r <= 1000000; r += 5000) sampleRolls.push(r);
  for (let r = 1050000; r <= 10000000; r += 50000) sampleRolls.push(r);
  sampleRolls.push(10000000);

  const findRoll = (pred) => {
    for (const itemKey of ["ms:1354", "ms:1355", "ms:1356", "ms:1357", "ms:1358", "ms:1359"]) {
      const probe = { lvl: 50, gold: 0, oTrong: 10, duCho: () => true, bag: [{ k: itemKey, n: 1, u: 1, het: MARCH_1 }] };
      for (const r of sampleRolls) {
        const plan = SK.dungPhao(probe, itemKey, FEB, r);
        if (plan.ok && pred(plan)) return { itemKey, roll: r, plan };
      }
    }
    return null;
  };

  const maskCase = findRoll((p) => p.award.some((a) => a.hetThang === true));
  const oreCase = findRoll((p) => p.award.some((a) => a.hetThang !== true));
  const noPrizeCase = findRoll((p) => p.award.length === 0 && p.expDelta > 0);
  assert.ok(maskCase, "expected roll awarding month-expiring mask");
  assert.ok(oreCase, "expected roll awarding non-expiring ore/item");
  assert.ok(noPrizeCase, "expected roll awarding EXP only");

  state.roll = maskCase.roll;
  const hMask = {
    lvl: 50,
    exp: 0,
    gold: 0,
    uN: 300,
    bag: [
      { k: maskCase.itemKey, n: 1, u: 101, het: MARCH_1 },
      { k: maskCase.itemKey, n: 1, u: 202, het: MARCH_1 },
    ],
  };
  usePhao(hMask, hMask.bag[0], BY.get(maskCase.itemKey), "k1");
  assert.equal(hMask.bag.some((it) => it.u === 101), false);
  assert.equal(hMask.bag.some((it) => it.u === 202 && it.k === maskCase.itemKey), true);
  const maskAward = maskCase.plan.award.find((a) => a.hetThang === true);
  const maskItem = hMask.bag.find((it) => it.k === maskAward.k && it.u > 300);
  assert.ok(maskItem);
  assert.equal(maskItem.het, MARCH_1);
  assert.equal(hMask.thangSuKien.feb["2027"].usedByItem[maskCase.itemKey], 1);

  state.roll = oreCase.roll;
  const hOre = { lvl: 50, exp: 0, gold: 0, uN: 400, bag: [{ k: oreCase.itemKey, n: 1, u: 401, het: MARCH_1 }] };
  usePhao(hOre, hOre.bag[0], BY.get(oreCase.itemKey), "k2");
  const oreAward = oreCase.plan.award.find((a) => a.hetThang !== true);
  const oreItem = hOre.bag.find((it) => it.k === oreAward.k && it.u > 400);
  assert.ok(oreItem);
  assert.equal(Object.hasOwn(oreItem, "het"), false);
  assert.equal(hOre.thangSuKien.feb["2027"].usedByItem[oreCase.itemKey], 1);

  state.roll = noPrizeCase.roll;
  state.lenCapCalls = 0;
  const hExp = { lvl: 50, exp: 100, gold: 0, uN: 500, bag: [{ k: noPrizeCase.itemKey, n: 1, u: 501, het: MARCH_1 }] };
  const expRes = usePhao(hExp, hExp.bag[0], BY.get(noPrizeCase.itemKey), "k3");
  assert.equal(hExp.bag.length, 0);
  assert.equal(hExp.exp, 100 + noPrizeCase.plan.expDelta);
  assert.equal(state.lenCapCalls, 1);
  assert.equal(hExp.thangSuKien.feb["2027"].usedByItem[noPrizeCase.itemKey], 1);
  assert.match(expRes.msg, /kinh nghiệm/);

  state.freeSlots = 9;
  const hNine = { lvl: 50, exp: 50, gold: 0, uN: 600, bag: [{ k: noPrizeCase.itemKey, n: 1, u: 601, het: MARCH_1 }] };
  const snapNine = structuredClone(hNine);
  assert.throws(() => usePhao(hNine, hNine.bag[0], BY.get(noPrizeCase.itemKey), "k4"));
  assert.deepEqual(hNine, snapNine);

  state.freeSlots = 10;
  const hExpired = { lvl: 50, exp: 50, gold: 0, uN: 700, bag: [{ k: noPrizeCase.itemKey, n: 1, u: 701, het: FEB }] };
  const snapExpired = structuredClone(hExpired);
  assert.throws(() => usePhao(hExpired, hExpired.bag[0], BY.get(noPrizeCase.itemKey), "k5"), /hết hạn/);
  assert.deepEqual(hExpired, snapExpired);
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


test("February Phong Phao recipes use confirmed thresholds, costs, and consolation", () => {
  febOn();
  const cases = [
    ["febGhepPhaoTieu", [["ms:1351", 10], ["ms:1352", 2]], 1000, 0.69999, "ms:1354", 0.7, "ms:1357"],
    ["febGhepPhaoTrung", [["ms:1352", 10], ["ms:1353", 2]], 3000, 0.49999, "ms:1355", 0.5, "ms:1358"],
    ["febGhepPhaoDai", [["ms:1353", 100]], 5000, 0.19999, "ms:1356", 0.2, "ms:1359"],
  ];
  for (const [recipe, inputs, cost, threshold, output, boundary, consolation] of cases) {
    const h = { lvl: 50, gold: cost, bag: inputs.map(([k, n]) => ({ k, n })), duCho: () => true };
    const before = { ...h, bag: h.bag.map((item) => ({ ...item })) };
    const win = SK.che(h, recipe, FEB, () => threshold);
    assert.equal(win.ok, true);
    assert.deepEqual(win.consume, inputs.map(([k, n]) => ({ k, n })));
    assert.equal(win.goldDelta, -cost);
    assert.deepEqual(win.award, recipe === "febGhepPhaoTrung" ? [{ k: output, n: 1 }, { k: "ms:1353", n: 1 }] : [{ k: output, n: 1 }]);
    assert.equal(win.craftFailed, false);
    assert.deepEqual(h, before);
    const lose = SK.che(h, recipe, FEB, () => boundary);
    assert.equal(lose.ok, true);
    assert.equal(lose.craftFailed, true);
    assert.deepEqual(lose.award, [{ k: consolation, n: 1 }]);
    assert.equal(lose.goldDelta, -cost);
  }
  const poor = { lvl: 50, gold: 999, bag: [{ k: "ms:1351", n: 10 }, { k: "ms:1352", n: 2 }], duCho: () => true };
  const before = { ...poor, bag: poor.bag.map((item) => ({ ...item })) };
  assert.equal(SK.che(poor, "febGhepPhaoTieu", FEB, () => 0).ok, false);
  assert.deepEqual(poor, before);
});
