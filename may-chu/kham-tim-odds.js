"use strict";

const { ORE_VALUES, sortedValueOdds } = require("./duc-do-tim");

const SOCKET_VALUE = [0, 50000, 200000, 300000, 500000, 1000000, 3000000];
// 1ClickFull compound_header.lua:255–266. Slopes apply to value bands, not item positions.
function weightedExtras(base, total) {
  return total - .1 * [0.5, 1, 1.5, 2].reduce((sum, band) => sum + Math.max(0, total - base * band), 0);
}
const GRADE = [70, 71, 72, 73, 74, 75, 77, 80, 90, 100];
const SERIES = { 115: [100, 65, 100, 40, 40], 136: [60, 60, 100, 50, 50], 137: [80, 80, 100, 50, 50] };
const TABLES = {
  115: [[1,1,1,1,.2,.2,.5,.5,.5], [30,20,20,2,.5,.5,1,1,1], [50,35,40,40,1,1,12,12,50]],
  136: [[5,12,.5,5], [12,30,.8,8], [20,100,1.2,15], [40,200,1.8,30], [60,300,2.4,45], [80,350,3.2,50], [100,400,4,60], [120,450,5,70], [140,500,6.5,80], [300,800,9,150]],
  137: [[8,5,.6,.8], [18,10,1,1.8], [40,15,1.5,4], [90,24,2.2,9], [150,35,2.8,15], [180,40,3.6,18], [200,45,4.8,20], [220,50,6,22], [240,55,8,24], [500,100,12,50]],
};

function enchaseOdds({ sockets, level, detail, particular, series, magic, oreValue, crystalValue, extraValue } = {}) {
  if (![sockets, level, detail, particular, series, magic, oreValue].every(Number.isSafeInteger) || sockets < 1 || sockets > 6 || level < 1 || level > 10 || detail < 0 || detail > 1 || particular < 0 || series < 0 || series > 4 || ![115, 136, 137].includes(magic) || oreValue <= 0) return null;
  if (particular >= (detail === 0 ? 6 : 3)) particular = 0;
  const t = particular + (detail === 1 ? 6 : 0);
  const refined = crystalValue !== undefined || extraValue !== undefined;
  if (refined && (!Number.isSafeInteger(crystalValue) || crystalValue <= 0 || (!Number.isSafeInteger(extraValue ?? 0) || (extraValue ?? 0) < 0))) return null;
  const pricedSockets = refined ? sockets : Math.min(sockets, 5);
  const base = SOCKET_VALUE[pricedSockets - 1];
  const old = SOCKET_VALUE[pricedSockets];
  const inputValue = refined ? old + oreValue + crystalValue + weightedExtras(oreValue + crystalValue, extraValue ?? 0) : oreValue;
  const column = magic === 115 ? t : magic === 136 ? [0,0,0,1,1,2,3,3,3][t] : [0,0,0,1,2,2,3,3,3][t];
  const rows = magic === 115 ? [0,0,0,1,1,1,2,2,2,2] : Array.from({length: 10}, (_, i) => i);
  const bonusRows = magic === 115 ? [10,20,30] : null;
  const weight = GRADE[level - 1] / 100;
  const candidates = rows.map((rowIndex, i) => {
    const coefficient = TABLES[magic][rowIndex][column];
    const bonus = bonusRows ? bonusRows[rowIndex] : i + 1;
    const value = base + weight * (coefficient * 1e6 * (SERIES[magic][series] / 100));
    return { value, bonusValue: bonus };
  });
  if (candidates.some((x) => x.value > old)) candidates.push({ value: old, bonusValue: null, failure: true });
  candidates.sort((a, b) => a.value - b.value);
  const odds = sortedValueOdds(inputValue, candidates.map((x) => x.value));
  const outcomes = [];
  candidates.forEach((candidate, i) => {
    if (!odds[i]) return;
    const value = candidate.failure ? null : candidate.bonusValue;
    const prior = outcomes.find((x) => x.value === value);
    if (prior) prior.odds += odds[i];
    else outcomes.push({ value, odds: odds[i] });
  });
  const residual = Math.max(0, 1 - outcomes.reduce((sum, x) => sum + x.odds, 0));
  if (residual > (refined ? 1e-12 : 0)) {
    const failure = outcomes.find((x) => x.value === null);
    if (failure) failure.odds += residual;
    else outcomes.push({ value: null, odds: residual });
  }
  return { fee: 10000, outcomes };
}

function enchase(h, body, catalog, gearLevel, rng = Math.random, preview = false) {
  const invalid = () => { const e = new Error("Yêu cầu khảm không hợp lệ"); e.code = 400; throw e; };
  if (!h || !Array.isArray(h.bag) || !Number.isSafeInteger(h.gold) || h.gold < 10000 || !body || typeof body !== "object" || Array.isArray(body) || !(catalog instanceof Map) || !Number.isSafeInteger(gearLevel) || gearLevel < 1 || gearLevel > 10 || typeof rng !== "function") invalid();
  if (!Number.isSafeInteger(body.u) || body.u <= 0 || !Number.isSafeInteger(body.ore) || body.ore <= 0 || body.u === body.ore) invalid();
  const bag = h.bag, gear = bag.find((it) => it && it.u === body.u), ore = bag.find((it) => it && it.u === body.ore);
  const weapon = gear && typeof gear.k === "string" && /^(meleeweapon|rangeweapon):[1-9]\d*$/.test(gear.k);
  if (!weapon || !ore || !Number.isSafeInteger(ore.n) || ore.n !== 1 || !Number.isInteger(gear.loKham) || gear.loKham < 1 || gear.loKham > 6 || !Array.isArray(gear.d) || gear.d.length !== 0 || gear.dt || gear.het || (gear.kbh && gear.kbh !== 2) || gear.tk || gear.pp || gear.vv || ore.het || ore.kbh || ore.tk || ore.dt || ore.pp || ore.vv || Object.values(h.equip || {}).some((it) => it && (it.u === gear.u || it.u === ore.u))) invalid();
  const def = catalog.get(gear.k), oreMatch = typeof ore.k === "string" && /^ms:200:(115|136|137):(10|[1-9])$/.exec(ore.k);
  const oreDef = oreMatch && catalog.get(ore.k), magic = oreMatch && Number(oreMatch[1]), oreLevel = oreMatch && Number(oreMatch[2]);
  if (!def || def.gr !== "xanh" || (def.t !== 0 && def.t !== 1) || !Number.isSafeInteger(def.p) || bag.filter((it) => it && (it.u === gear.u || it.u === ore.u)).length !== 2 || !oreDef || oreDef.ptc !== 200 || oreDef.magic !== magic || oreDef.cap !== oreLevel || oreDef.ktc !== 1 || oreDef.kc !== 1) invalid();
  const quote = enchaseOdds({ sockets: gear.loKham, level: gearLevel, detail: def.t, particular: def.p, series: gear.s, magic, oreValue: ORE_VALUES[oreLevel - 1] });
  if (!quote) invalid();
  if (preview === true) return quote;
  const roll = rng();
  if (!Number.isFinite(roll) || roll < 0 || roll > 1) invalid();
  let cumulative = 0, outcome = null;
  for (const item of quote.outcomes) { cumulative += item.odds; if (item.odds > 0 && roll <= cumulative) { outcome = item.value; break; } }
  const nextBag = bag.filter((it) => it !== ore);
  if (outcome !== null) {
    const key = magic === 115 ? "attackspeed_v" : magic === 136 ? "steallifeenhance_p" : "stealmanaenhance_p";
    const nextGear = { ...gear, d: [[key, outcome]] };
    nextBag[nextBag.indexOf(gear)] = nextGear;
  }
  h.bag = nextBag; h.gold -= quote.fee;
  return { ok: outcome === null ? 0 : 1, msg: outcome === null ? "Khảm thất bại — mất khoáng và phí" : "Khảm thành công", value: outcome };
}

module.exports = { enchaseOdds, enchase, weightedExtras };
