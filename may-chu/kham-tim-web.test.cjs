"use strict";

const assert = require("node:assert/strict");
const { forge } = require("./duc-do-tim.js");
const { act } = require("./kham-tim-web-action.js");

(async () => {
  const { webRawDefs, webOreDefs } = await import("../src/game/kham-tim-web-catalog.js");
  const rows = [
    { k: "acold", a: 1, pre: 1, se: -1, lv: 2, p: [[5, 9]], w: [1] },
    { k: "bcold", a: 2, pre: 0, se: 2, lv: 3, p: [[10, 15]], w: [1] },
  ];
  const catalog = new Map([
    ["meleeweapon:1", { t: 0, gr: "xanh" }],
    ["ms:149", { ptc: 149, cap: 1, ktc: 1 }],
    ["ms:147:4", { cap: 4, ktc: 1 }],
    ["qk:238", { ktc: 1 }],
    ...webRawDefs(), ...webOreDefs(rows),
  ]);
  const seed = () => ({ gold: 100000, uN: 20, equip: {}, bag: [
    { k: "meleeweapon:1", s: 2, m: "m", x: 7, y: 8, d: [], u: 11 },
    { k: "ms:147:4", n: 2, u: 12, kbh: 2 },
  ] });
  const h = seed();
  const forged = forge(h, { u: 11, ores: [{ u: 12, n: 2 }] }, catalog, () => 1);
  assert.ok(forged.loKham >= 2, `expected >=2 sockets, got ${forged.loKham}`);
  const gear = h.bag.find(x => x.u === h.uN);
  h.uN = 100;
  assert.equal(gear.kbh, 2);
  assert.deepEqual(gear.d, []);
  const donor = { k: "meleeweapon:1", s: 2, m: "m", x: 7, y: 8, d: [["acold", 5]], u: 30 };
  h.bag.push(donor, { k: "ms:149", n: 2, u: 31 }, { k: "ms:147:4", n: 2, u: 32, kbh: 2 }, { k: "qk:238", n: 2, u: 33 });
  const tach = { viec: "tach", u: donor.u, slot: 1, raw: 31, crystal: 32, additive: 33 };
  const beforePreview = structuredClone(h); let rolls = 0;
  assert.equal(act(h, tach, catalog, rows, 10, () => { rolls++; return 0; }, true).odds[1], 0.66);
  assert.deepEqual(h, beforePreview); assert.equal(rolls, 0);
  const extracted = act(h, tach, catalog, rows, 10, () => 0);
  assert.equal(extracted.ok, 1);
  const stone = h.bag.find(x => x.u === h.uN);
  assert.equal(stone.kbh, 2);
  assert.equal(stone.k, "ms:ht-stone:1:2:acold:2");
  assert.deepEqual([stone.x, stone.y], [donor.x, donor.y]);
  assert.equal(h.bag.some(x => x.u === donor.u), false);
  h.bag.push({ k: "ms:147:4", n: 2, u: 34, kbh: 2 }, { k: "ms:ht-stone:2:2:bcold:3", n: 1, u: 35 });
  const kham = { viec: "khamTim", u: gear.u, slot: 1, ore: stone.u, crystal: 34 };
  assert.equal(act(h, kham, catalog, rows, 10, () => 0).ok, 1);
  assert.deepEqual(h.bag.find(x => x.u === gear.u).d, [["acold", 7]]);
  const second = { viec: "khamTim", u: gear.u, slot: 2, ore: 35, crystal: 34 };
  const saved = JSON.stringify(h), reloaded = JSON.parse(saved);
  const wrongSeries = JSON.parse(saved);
  wrongSeries.bag.find(x => x.u === gear.u).s = 1;
  const beforeWrong = structuredClone(wrongSeries);
  assert.throws(() => act(wrongSeries, second, catalog, rows, 10, () => 0), e => e.code === 400);
  assert.deepEqual(wrongSeries, beforeWrong);
  assert.equal(act(reloaded, second, catalog, rows, 10, () => 0).ok, 1);
  const socketed = reloaded.bag.find(x => x.u === gear.u);
  assert.deepEqual(socketed.d, [["acold", 7], ["bcold", 13]]);
  assert.equal(socketed.kbh, 2);
  const failed = seed();
  const failedGear = { k: "meleeweapon:1", s: 2, m: "m", x: 7, y: 8, d: [], loKham: 2, u: 40 };
  failed.bag[0] = failedGear;
  failed.bag.push({ k: "ms:ht-stone:1:2:acold:2", n: 1, u: 41 }, { k: "ms:147:4", n: 1, u: 42, kbh: 2 });
  const fee = failed.gold, failedBefore = structuredClone(failed);
  const failure = act(failed, { viec: "khamTim", u: 40, slot: 1, ore: 41, crystal: 42 }, catalog, rows, 10, () => 1);
  assert.equal(failure.ok, 0);
  assert.strictEqual(failed.bag.find(x => x.u === 40), failedGear);
  assert.deepEqual(failedGear, failedBefore.bag[0]);
  assert.equal(failed.gold, fee - 10000);
  assert.equal(failed.bag.find(x => x.u === 41), undefined);
  assert.equal(failed.bag.find(x => x.u === 42), undefined);
  const lost = structuredClone(beforePreview);
  const miss = act(lost, tach, catalog, rows, 10, () => 1);
  assert.equal(miss.ok, 0);
  assert.equal(lost.bag.some(x => x.u === donor.u), false);
  assert.equal(lost.uN, beforePreview.uN);
  assert.equal(lost.gold, beforePreview.gold - 5000);
  const rejectSame = (body) => {
    const state = seed(); state.bag[0] = { ...failedGear, u: 50, loKham: 2 };
    state.bag.push({ k: "ms:ht-stone:1:x:acold:2", n: 1, u: 51 }, { k: "ms:147:4", n: 1, u: 52 });
    const prior = structuredClone(state), id = state.uN;
    assert.throws(() => act(state, body, catalog, rows, 10, () => 0), e => e.code === 400);
    assert.deepEqual(state, prior); assert.equal(state.uN, id);
  };
  rejectSame({ viec: "khamTim", u: 50, slot: 2, ore: 51, crystal: 52 });
  rejectSame({ viec: "khamTim", u: 50, slot: 1, ore: 51, crystal: 51 });
  rejectSame({ viec: "khamTim", u: 50, slot: 1, ore: 51, crystal: 52 }); // Old neutral stone stays in save.
  const wideRows = [{ ...rows[0], p: [[0, 100]] }, rows[1]];
  const stocked = seed();
  stocked.bag[0] = { ...failedGear };
  stocked.bag.push({ k: "ms:ht-stone:1:2:acold:2", n: 1, u: 41 }, { k: "qk:238", n: 8, u: 43 },
    { k: "ms:147:1", n: 1, u: 44 });
  catalog.set("ms:147:1", { cap: 1, ktc: 1 });
  const request = { viec: "khamTim", u: 40, slot: 1, ore: 41, crystal: 12 };
  const untouched = structuredClone(stocked);
  const noRoll = () => assert.fail("preview/rejection must not roll");
  const quote = body => act(stocked, body, catalog, wideRows, 10, noRoll, true).outcomes[0];
  const one = quote({ ...request, extras: [43] });
  const two = quote({ ...request, extras: [43, 43] });
  const six = quote({ ...request, extras: Array(6).fill(43) });
  const eight = quote({ ...request, extras: Array(8).fill(43) });
  const high = quote(request), low = quote({ ...request, crystal: 44 });
  assert.ok(high.odds > low.odds && high.value > low.value);
  assert.ok(two.value > one.value && one.value > high.value && eight.value > six.value);
  assert.deepEqual(stocked, untouched);
  const wrongOdd = structuredClone(stocked);
  wrongOdd.bag[0].s = 3;
  const wrongOddBefore = structuredClone(wrongOdd);
  assert.throws(() => act(wrongOdd, request, catalog, wideRows, 10, noRoll), { code: 400 });
  assert.deepEqual(wrongOdd, wrongOddBefore);
  assert.equal(act(stocked, { ...request, extras: [43, 43] }, catalog, wideRows, 10, () => 0).value, two.value);
  assert.equal(stocked.bag.find(it => it.u === 43).n, 6);
  const retry = structuredClone(untouched);
  retry.bag.find(it => it.u === 43).n = 1;
  const retryBefore = structuredClone(retry);
  assert.throws(() => act(retry, { ...request, extras: [43, 43] }, catalog, wideRows, 10, noRoll), { code: 400 });
  assert.deepEqual(retry, retryBefore);
  const refinedKey = "ms:200:115:1";
  catalog.set("meleeweapon:1", { ...catalog.get("meleeweapon:1"), p: 0 });
  catalog.set(refinedKey, { ptc: 200, magic: 115, cap: 1, kc: 1, ktc: 1 });
  catalog.set("ms:122", { ktc: 1 });
  const refined = { gold: 20000, uN: 50, bag: [
    { k: "meleeweapon:1", u: 1, s: 2, loKham: 6, d: [] }, { k: refinedKey, u: 2, n: 1 },
    { k: "ms:147:1", u: 3, n: 2 }, { k: "ms:122", u: 4, n: 3 }, { k: "ms:147:4", u: 5, n: 1 },
  ] };
  const noExtras = { viec: "khamTim", u: 1, ore: 2, slot: 1, crystal: 3 };
  const withExtras = { ...noExtras, extras: [4, 4] }, refinedBefore = structuredClone(refined);
  const price = body => act(refined, body, catalog, rows, 10, noRoll, true).outcomes;
  const priced = price(withExtras);
  assert.notDeepEqual(priced, price(noExtras));
  assert.notDeepEqual(price(noExtras), price({ ...noExtras, crystal: 5 }));
  for (const bad of [{ crystal: undefined }, { extras: [2] }, { extras: [4, 4, 4, 4] }, { slot: 2 }]) {
    assert.throws(() => act(refined, { ...noExtras, ...bad }, catalog, rows, 10, noRoll), { code: 400 });
  }
  assert.deepEqual(refined, refinedBefore);
  assert.ok(priced.some(x => x.value === null) && priced.some(x => x.value !== null));
  let cumulative = 0;
  for (const { value, odds } of priced) {
    const trial = structuredClone(refined), roll = cumulative + odds / 2;
    cumulative += odds;
    assert.equal(act(trial, withExtras, catalog, rows, 10, () => roll).value, value);
    assert.equal(trial.gold, 10000);
    assert.deepEqual(trial.bag[0].d, value === null ? [] : [["attackspeed_v", value]]);
    assert.deepEqual(trial.bag.map(it => [it.u, it.n]), [[1, undefined], [3, 1], [4, 1], [5, 1]]);
  }
  assert.ok(Math.abs(cumulative - 1) < 1e-12);

  const insured = structuredClone(refined);
  insured.bag[1].kbh = 2;
  const insuredBefore = structuredClone(insured);
  assert.deepEqual(act(insured, withExtras, catalog, rows, 10, noRoll, true).outcomes, priced);
  assert.deepEqual(insured, insuredBefore);
  let insuredCumulative = 0;
  for (const { value, odds } of priced) {
    const trial = structuredClone(insured), roll = insuredCumulative + odds / 2;
    insuredCumulative += odds;
    assert.equal(act(trial, withExtras, catalog, rows, 10, () => roll).value, value);
    assert.equal(trial.bag[0].kbh, value === null ? undefined : 2);
    assert.equal(trial.bag[0].loKham, 6);
    assert.deepEqual(trial.bag[0].d, value === null ? [] : [["attackspeed_v", value]]);
    assert.equal(trial.bag.some(it => it.u === 2), false);
    assert.equal(trial.gold, 10000);
  }
  insured.bag[1].kbh = 1;
  assert.throws(() => act(insured, withExtras, catalog, rows, 10, noRoll, true), { code: 400 });

  const sixthGearRows = Array.from({ length: 5 }, (_, i) => [`stat${i}`, 1]);
  const sixthCatalog = new Map(catalog);
  const sixthStoneKey = [...sixthCatalog.keys()].find(k => sixthCatalog.get(k)?.htSlot === 6 && sixthCatalog.get(k)?.htStat === "bcold");
  assert.ok(sixthStoneKey);
  const sixthState = seed();
  const sixthGear = { k: "meleeweapon:1", s: 2, m: "m", x: 7, y: 8, d: sixthGearRows, loKham: 6, u: 60, kbh: 2 };
  sixthState.bag[0] = sixthGear;
  sixthState.bag.push({ k: sixthStoneKey, n: 1, u: 61 }, { k: "ms:147:4", n: 1, u: 62, kbh: 2 });
  const sixthResult = act(sixthState, { viec: "khamTim", u: 60, slot: 6, ore: 61, crystal: 62 }, sixthCatalog, rows, 10, () => 0);
  assert.equal(sixthResult.ok, 1);
  assert.equal(sixthState.bag.find(x => x.u === 60).d.length, 6);
  assert.deepEqual(sixthState.bag.find(x => x.u === 60).d[5], ["bcold", 13]);
  const rejectSixth = ({ limit = 6, slot = 6, d = sixthGearRows, catalogArg = sixthCatalog, series = 2 } = {}) => {
    const state = seed(); state.bag[0] = { ...sixthGear, loKham: limit, d, s: series, u: 63 };
    state.bag.push({ k: sixthStoneKey, n: 1, u: 64 }, { k: "ms:147:4", n: 1, u: 65, kbh: 2 });
    const prior = structuredClone(state);
    assert.throws(() => act(state, { viec: "khamTim", u: 63, slot, ore: 64, crystal: 65 }, catalogArg, rows, 10, () => 0), e => e.code === 400);
    assert.deepEqual(state, prior);
  };
  rejectSixth({ limit: 5 });
  const wrongElementCatalog = new Map(sixthCatalog);
  rejectSixth({ series: 1 });
  rejectSixth({ d: sixthGearRows.slice(0, 4) });
  console.log("kham-tim web regression: all checks passed");
})().catch(error => { console.error(error); process.exitCode = 1; });
