"use strict";

const { ORE_VALUES, sortedValueOdds } = require("./duc-do-tim");
const STAT_BASES = Object.freeze({
  attackspeed_v: Object.freeze({ 10: 1000000, 20: 3000000, 30: 8000000 }),
  steallifeenhance_p: Object.freeze([3000000, 10000000, 15000000, 30000000, 40000000, 50000000, 80000000, 100000000, 120000000, 150000000]),
  stealmanaenhance_p: Object.freeze([3000000, 10000000, 15000000, 30000000, 40000000, 50000000, 80000000, 100000000, 120000000, 150000000]),
});

function extractionValue(main, extras) {
  let score = main;
  for (const [threshold, weight] of [[2, .6], [1.5, .7], [1, .8], [.5, .9], [0, 1]]) {
    const segment = Math.max(0, extras - main * threshold);
    score += segment * weight;
    extras -= segment;
  }
  return score;
}

function distillOdds(line, crystalValue = 0, extras = 0) {
  if (!Array.isArray(line) || line.length !== 2 || !Number.isSafeInteger(crystalValue) || crystalValue < 0 || !Number.isSafeInteger(extras) || extras < 0) return null;
  const [key, value] = line;
  if (typeof key !== "string" || !Number.isSafeInteger(value)) return null;
  const bases = STAT_BASES[key];
  const base = key === "attackspeed_v"
    ? bases && bases[value]
    : (key === "steallifeenhance_p" || key === "stealmanaenhance_p") && value >= 1 && value <= 10
      ? bases[value - 1]
      : undefined;
  if (base === undefined || !Number.isSafeInteger(base + crystalValue)) return null;
  return { fee: 5000, odds: sortedValueOdds(extractionValue(base + crystalValue, extras), ORE_VALUES) };
}

function distill(h, body, catalog, rng = Math.random, preview = false) {
  const invalid = () => { const e = new Error("Yêu cầu tách không hợp lệ"); e.code = 400; throw e; };
  if (!h || !Array.isArray(h.bag) || !Number.isSafeInteger(h.gold) || h.gold < 5000 || !Number.isSafeInteger(h.uN) || h.uN < 0 || !body || typeof body !== "object" || Array.isArray(body) || !(catalog instanceof Map) || typeof rng !== "function") invalid();
  if (!Number.isSafeInteger(body.u) || body.u <= 0 || !Number.isSafeInteger(body.raw) || body.raw <= 0 || body.u === body.raw) invalid();
  const bag = h.bag, donor = bag.find((it) => it && it.u === body.u), raw = bag.find((it) => it && it.u === body.raw);
  const weapon = donor && typeof donor.k === "string" && /^(meleeweapon|rangeweapon):[1-9]\d*$/.test(donor.k);
  if (!weapon || !raw || !Number.isSafeInteger(raw.n) || raw.n <= 0 || raw.k !== "ms:149" || donor.loKham != null || donor.dt || donor.het || donor.kbh || donor.tk || donor.pp || donor.vv || raw.het || raw.kbh || raw.tk || raw.dt || raw.pp || raw.vv || Object.values(h.equip || {}).some((it) => it && (it.u === donor.u || it.u === raw.u))) invalid();
  const def = catalog.get(donor.k), rawDef = catalog.get(raw.k);
  if (!def || def.gr !== "xanh" || !rawDef || rawDef.ptc !== 149 || rawDef.cap !== 1 || rawDef.ktc !== 1) invalid();
  const lines = Array.isArray(donor.d) ? donor.d : [];
  const aliases = { atkSpeed: "attackspeed_v", hutSinh: "steallifeenhance_p", hutNoi: "stealmanaenhance_p" };
  const magic = { attackspeed_v: 115, steallifeenhance_p: 136, stealmanaenhance_p: 137 };
  const line = lines[0];
  if (!Array.isArray(line) || line.length !== 2 || typeof line[0] !== "string" || !Number.isSafeInteger(line[1]) || !Number.isSafeInteger(donor.s) || donor.s < 0 || donor.s > 4) invalid();
  const key = aliases[line[0]] || line[0];
  if (!Object.hasOwn(STAT_BASES, key)) invalid();
  const quote = distillOdds([key, line[1]], 0);
  if (!quote) invalid();
  for (let level = 1; level <= 10; level++) {
    const outputDef = catalog.get(`ms:200:${magic[key]}:${level}`);
    if (!outputDef || outputDef.ptc !== 200 || outputDef.magic !== magic[key] || outputDef.cap !== level || outputDef.kc !== 1) invalid();
  }
  const quoteResult = { fee: quote.fee, odds: quote.odds };
  if (preview === true) return quoteResult;
  if (h.uN >= 2147483647 || bag.some((it) => it && it.u === h.uN + 1) || Object.values(h.equip || {}).some((it) => it && it.u === h.uN + 1)) invalid();
  const roll = rng();
  if (!Number.isFinite(roll) || roll < 0 || roll > 1) invalid();
  let cumulative = 0, level = 0;
  for (let i = 0; i < quote.odds.length; i++) { cumulative += quote.odds[i]; if (cumulative > 0 && roll <= cumulative) { level = i + 1; break; } }
  const nextBag = bag.filter((it) => it !== donor && (it !== raw || raw.n > 1)).map((it) => it === raw ? { ...raw, n: raw.n - 1 } : it);
  const output = level ? { k: `ms:200:${magic[key]}:${level}`, n: 1, u: h.uN + 1, x: donor.x, y: donor.y } : null;
  if (output) nextBag.push(output);
  h.bag = nextBag; h.gold -= 5000;
  if (output) h.uN += 1;
  return { ok: output ? 1 : 0, level: output ? level : null, msg: output ? `Tách thành công — cấp ${level}` : "Tách thất bại — mất vũ khí, khoáng và phí" };
}

module.exports = { distillOdds, distill, extractionValue };
