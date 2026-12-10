'use strict';

const { extractQuote, socketQuote } = require('./kham-tim-web');
const { distillOdds } = require('./kham-tim-distill');
const { ORE_VALUES } = require('./duc-do-tim');
const { enchaseOdds, weightedExtras } = require('./kham-tim-odds');
const { rawKey, magicKey } = require('../src/game/kham-tim-web-catalog.js');

const TYPES = { 0: 'meleeweapon', 1: 'rangeweapon', 2: 'armor', 5: 'boot', 6: 'belt', 7: 'helm', 8: 'cuff' };
const LEGACY_ALIASES = { atkSpeed: 'attackspeed_v', hutSinh: 'steallifeenhance_p', hutNoi: 'stealmanaenhance_p' };
const BALANCED_MAGIC = { attackspeed_v: 115, steallifeenhance_p: 136, stealmanaenhance_p: 137 };
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const safe = (n, min = 0, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n >= min && n <= max;
const ADDITIVE = { 'qk:238': 5, 'qk:239': 10, 'qk:240': 15, 'ms:124': 15 };
const EXTRA_VALUE = { 'qk:238': 50000000, 'qk:239': 50000000, 'qk:240': 50000000, 'ms:122': 600000, 'ms:123': 1200000, 'ms:124': 3000000 };
const UNIVERSAL_LOCKS = ['dt', 'het', 'tk', 'pp', 'vv', 'kbhHet'];

function act(h, body, catalog, rows, gearLevel, rng = Math.random, preview = false) {
  const invalid = () => { const e = new Error('Yêu cầu tách/khảm không hợp lệ'); e.code = 400; throw e; };
  if (!h || !Array.isArray(h.bag) || !safe(h.gold) || !safe(h.uN, 0, 2147483647) ||
        !body || typeof body !== 'object' || Array.isArray(body) || !(catalog instanceof Map) || !Array.isArray(rows) ||
      typeof rng !== 'function' || !['tach', 'khamTim'].includes(body.viec) || !safe(body.u, 1) || !safe(body.slot, 1, 6) ||
      (own(body, 'crystal') && !safe(body.crystal, 1)) || (body.viec === 'khamTim' && !own(body, 'crystal')) || (own(body, 'additive') && !safe(body.additive, 1)) || (own(body, 'fortune') && (!safe(body.fortune, 1) || body.viec !== 'khamTim')) || (own(body, 'extras') && (!Array.isArray(body.extras) || body.extras.length > 8 || own(body, 'additive') || own(body, 'fortune') || Array.from(body.extras).some(uid => !safe(uid, 1)))) ||
        (body.viec === 'tach' ? (!safe(body.raw, 1) || own(body, 'ore') || own(body, 'fortune')) : (!safe(body.ore, 1) || own(body, 'raw')))) invalid();
  const bag = h.bag, equipped = Object.values(h.equip || {}).filter(Boolean);
  const unique = uid => { const found = bag.filter(it => it && it.u === uid); return found.length === 1 ? found[0] : null; };
  const gear = unique(body.u), primaryUid = body.viec === 'tach' ? body.raw : body.ore;
  const material = unique(primaryUid), crystal = own(body, 'crystal') ? unique(body.crystal) : null, additive = own(body, 'additive') ? unique(body.additive) : null, fortune = own(body, 'fortune') ? unique(body.fortune) : null;
  const extras = own(body, 'extras') ? body.extras.map(unique) : [];
  const primary = [gear, material, ...(own(body, 'crystal') ? [crystal] : []), ...(own(body, 'additive') ? [additive] : []), ...(own(body, 'fortune') ? [fortune] : [])];
  const inputs = [...primary, ...extras];
  const spent = new Map();
  for (const item of inputs.slice(1)) spent.set(item, (spent.get(item) || 0) + 1);
  if (!gear || (gear.n != null && gear.n !== 1) || Array.from(spent).some(([it, count]) => !it || !safe(it.n, count)) || new Set(primary).size !== primary.length || primary.some(it => extras.includes(it)) ||
      equipped.some(it => inputs.some(input => it.u === input.u))) invalid();
  const gearDef = catalog.get(gear.k);
  const typeMatch = typeof gear.k === 'string' && /^(meleeweapon|rangeweapon|armor|boot|belt|helm|cuff):[1-9]\d*$/.exec(gear.k);
  if (!typeMatch || gear.k.split(':')[0] !== TYPES[gearDef?.t] || !safe(gear.s, 0, 4) || gearDef?.gr !== 'xanh' ||
      !Array.isArray(gear.d) || Array.from(gear.d).some(line => !Array.isArray(line) || line.length !== 2 || typeof line[0] !== 'string' || !safe(line[1])) ||
      UNIVERSAL_LOCKS.some(k => gear[k]) || gear.temporary || (gear.kbh && !(body.viec === 'khamTim' && gear.kbh === 2))) invalid();
  const unlocked = it => !UNIVERSAL_LOCKS.some(k => it[k]) && !it.temporary;
  if (!unlocked(material) || (crystal && !unlocked(crystal)) || (additive && !unlocked(additive)) || (fortune && !unlocked(fortune))) invalid();
  if (extras.some(it => !unlocked(it) || !Object.hasOwn(EXTRA_VALUE, it.k) || catalog.get(it.k)?.ktc !== 1 || (it.kbh && it.kbh !== 2))) invalid();
  const crystalDef = crystal && catalog.get(crystal.k), crystalTierMatch = crystal && /^ms:147:(10|[1-9])$/.exec(crystal.k || '');
  if (crystal && (!crystalTierMatch || Number(crystalTierMatch[1]) !== crystalDef?.cap || crystalDef?.ktc !== 1 ||
      (crystal.kbh && !(crystal.kbh === 2 && /^ms:147:[456]$/.test(crystal.k))))) invalid();
  let addPoints = 0;
  if (additive) {
    addPoints = ADDITIVE[additive.k] || 0;
    if (!Number.isInteger(addPoints) || !addPoints || (additive.kbh && !(additive.kbh === 2 && additive.k !== 'ms:124')) || catalog.get(additive.k)?.ktc !== 1) invalid();
  }
  if (fortune && (fortune.k !== 'ms:124' || (fortune.kbh && fortune.kbh !== 2) || catalog.get(fortune.k)?.ktc !== 1 || (additive && !['qk:238', 'qk:239', 'qk:240'].includes(additive.k)))) invalid();
  if (fortune) addPoints += 15;
  const tier = crystalTierMatch ? Number(crystalTierMatch[1]) : 0, slot = body.slot, series = slot % 2 ? null : gear.s, stoneSeries = gear.s;
  let quote, stat, resultKey, magic;
  if (body.viec === 'tach') {
    if (gear.kbh || gear.loKham != null || slot > gear.d.length) invalid();
    const line = gear.d[slot - 1], key = line[0];
    const rawDef = catalog.get(material.k), expectedRaw = rawKey(slot, series);
    if (material.k !== expectedRaw || !rawDef || (slot === 1 ? rawDef.ptc !== 149 || rawDef.cap !== 1 || rawDef.ktc !== 1 : rawDef.htRaw !== slot || rawDef.htSeries !== series || rawDef.ktc !== 1) || (material.kbh && material.kbh !== 2)) invalid();
    const legacyStat = own(LEGACY_ALIASES, key) ? LEGACY_ALIASES[key] : key;
    if (slot === 1 && (gearDef.t === 0 || gearDef.t === 1) && own(BALANCED_MAGIC, legacyStat)) magic = BALANCED_MAGIC[legacyStat];
    const weighted = own(body, 'extras') || !crystal;
    const extraValue = extras.reduce((sum, it) => sum + EXTRA_VALUE[it.k], 0);
    if (magic) {
      const legacy = distillOdds([legacyStat, line[1]], crystal ? ORE_VALUES[tier - 1] : 0, extraValue + (additive ? EXTRA_VALUE[additive.k] : 0));
      if (!legacy || !magic) invalid();
      quote = { ...legacy, tier: 1 };
      for (let level = 1; level <= 10; level++) {
        const out = catalog.get(`ms:200:${magic}:${level}`);
        if (!out || out.ptc !== 200 || out.magic !== magic || out.cap !== level || out.kc !== 1) invalid();
      }
    } else {
      quote = extractQuote(rows, { type: gearDef.t, series: gear.s, slot, key, value: line[1], crystal: tier, additive: addPoints, ...(weighted ? { extraValue: extraValue + (additive ? EXTRA_VALUE[additive.k] : 0) } : {}) });
    }
    if (!quote || !safe(quote.tier, 1)) invalid();
    stat = key;
    if (!magic && weighted) {
      for (const [i, odds] of quote.odds.entries()) {
        if (!odds) continue;
        const out = catalog.get(magicKey(slot, stoneSeries, key, i + 1));
        if (!out || out.htSlot !== slot || out.htSeries !== stoneSeries || out.htStat !== key || out.cap !== i + 1 || out.ktc !== 1) invalid();
      }
    } else if (!magic) {
      resultKey = magicKey(slot, stoneSeries, key, quote.tier);
      const out = catalog.get(resultKey);
      if (!out || out.htSlot !== slot || out.htSeries !== stoneSeries || out.htStat !== key || out.cap !== quote.tier || out.ktc !== 1) invalid();
    }
  } else {
    if (!safe(gear.loKham, 1, 6) || slot !== gear.d.length + 1 || slot > gear.loKham || (material.kbh && material.kbh !== 2)) invalid();
    const def = catalog.get(material.k);
    const refined = /^ms:200:(115|136|137):(10|[1-9])$/.exec(material.k || '');
    const extraValue = extras.reduce((sum, it) => sum + EXTRA_VALUE[it.k], 0);
    if (refined) {
      const [, id, grade] = refined, oreLevel = Number(grade);
      magic = Number(id);
      if (slot !== 1 || gearDef.t > 1 || !safe(gearDef.p) || material.n !== 1 || material.kbh || additive || fortune ||
          def?.ptc !== 200 || def.magic !== magic || def.cap !== oreLevel || def.ktc !== 1 || def.kc !== 1) invalid();
      stat = Object.keys(BALANCED_MAGIC).find(key => BALANCED_MAGIC[key] === magic);
      quote = enchaseOdds({ sockets: gear.loKham, level: gearLevel, detail: gearDef.t, particular: gearDef.p,
        series: gear.s, magic, oreValue: ORE_VALUES[oreLevel - 1], crystalValue: ORE_VALUES[tier - 1], extraValue });
    } else {
      if (!def || def.htSlot !== slot || !safe(def.htSeries, 0, 4) || ((slot % 2 === 0 || !own(body, 'extras')) && def.htSeries !== gear.s) ||
          def.visible != null || def.ktc !== 1 || !safe(def.cap, 1, 10) || material.k !== magicKey(slot, def.htSeries, def.htStat, def.cap)) invalid();
      stat = def.htStat;
      const existing = new Set(gear.d.map(line => line[0]));
      const families = new Set(rows.filter(row => row?.k === stat && row.a != null).map(row => row.a));
      if (existing.has(stat) || rows.some(row => existing.has(row?.k) && families.has(row.a))) invalid();
      if (slot === 1 && gearDef.t <= 1 && (own(BALANCED_MAGIC, stat) || own(LEGACY_ALIASES, stat))) invalid();
      const base = ORE_VALUES[def.cap - 1] + ORE_VALUES[tier - 1];
      // ponytail: map weighted material value onto existing Web balance; native catalog odds require full gear valuation.
      const materialBonus = 10 * Math.log1p(4 * weightedExtras(base, extraValue) / base);
      quote = socketQuote(rows, { type: gearDef.t, series: gear.s, gearLevel, slot, key: stat,
        tier: def.cap, crystal: tier, additive: addPoints, materialBonus: own(body, 'extras') ? materialBonus : undefined });
    }
  }
  const fee = quote?.fee;
  if (!quote || !safe(fee) || h.gold < fee || (body.viec === 'tach' && (h.uN >= 2147483647 || bag.some(it => it && it.u === h.uN + 1) || equipped.some(it => it.u === h.uN + 1)))) invalid();
  const response = { slot, stat, fee, ...(body.viec === 'tach' ? { odds: quote.odds } : { outcomes: quote.outcomes }) };
  if (body.viec === 'tach') response.tier = quote.tier;
  if (preview) return response;
  const roll = rng();
  if (!Number.isFinite(roll) || roll < 0 || roll > 1) invalid();
  let value = null, level = null;
  if (body.viec === 'tach') {
    let sum = 0;
    const multi = !magic && (own(body, 'extras') || !crystal), last = quote.odds.findLastIndex(p => p > 0);
    for (let i = 0; i < quote.odds.length; i++) {
      sum += quote.odds[i];
      if (quote.odds[i] > 0 && (multi ? roll < sum || i === last : roll <= sum || (magic && i === last))) { level = i + 1; value = gear.d[slot - 1][1]; break; }
    }
    if (level != null && magic) resultKey = `ms:200:${magic}:${level}`;
    else if (level != null && multi) resultKey = magicKey(slot, stoneSeries, stat, level);
  } else {
    let sum = 0;
    const positive = quote.outcomes.filter(outcome => outcome.odds > 0);
    const last = positive.at(-1);
    for (const outcome of positive) { sum += outcome.odds; if (roll < sum || outcome === last) { value = outcome.value; break; } }
  }
  const bound = inputs.some(item => item.kbh === 2) ? { kbh: 2 } : {};
  const next = bag.flatMap(item => {
    if (spent.has(item)) return item.n === spent.get(item) ? [] : [{ ...item, n: item.n - spent.get(item) }];
    if (item !== gear) return [item];
    if (body.viec === 'tach') return value == null ? [] : [{ k: resultKey, n: 1, u: h.uN + 1, x: gear.x, y: gear.y, ...bound }];
    return value == null ? [gear] : [{ ...gear, d: [...gear.d, [stat, value]], ...bound }];
  });
  h.bag = next;
  h.gold -= fee;
  if (body.viec === 'tach' && value != null) h.uN++;
  return { ok: value == null ? 0 : 1, slot, ...(body.viec === 'tach' ? { level } : { value }), msg: value != null ? 'Thành công' : body.viec === 'tach' ? 'Tách thất bại — mất đồ nguồn, nguyên liệu và phí' : 'Khảm thất bại — giữ phôi, mất nguyên liệu và phí' };
}

module.exports = { act };
