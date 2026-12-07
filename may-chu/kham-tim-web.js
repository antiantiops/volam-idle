'use strict';

const TYPES = new Set([0, 1, 2, 5, 6, 7, 8]);
const int = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max;

function eligible(rows, type, series, slot, key) {
  if (!Array.isArray(rows)) return [];
  if (!TYPES.has(type) || !int(slot, 1, 6) || !int(series, 0, 4) || typeof key !== 'string') return [];
  return rows.filter(r => r && r.k === key && r.pre === (slot % 2 ? 1 : 0) &&
    (slot % 2 || r.se === series) && int(r.lv, 1, 10) &&
    Array.isArray(r.p) && Array.isArray(r.p[0]) && r.p[0].length >= 2 &&
    int(r.p[0][0], 0, Number.MAX_SAFE_INTEGER) && int(r.p[0][1], r.p[0][0], Number.MAX_SAFE_INTEGER) &&
    Array.isArray(r.w) && Number.isSafeInteger(r.w[type]) && r.w[type] > 0);
}

const nativeValues = require('./kham-tim-lay-values.json').values;
const oreValues = [10000, 50000, 225000, 900000, 3300000, 11314000, 36770000, 126070000, 462250000, 1849000000];

// Native V5 magicattriblevel.txt BASE_VALUE; Web determines which row applies.
const variants = { '1::111:4': [22, 24, 1000000], '1::96:2': [1, 1, 300000] };
function gearValue(row, value) {
  const id = `${row.pre}:${row.se === -1 ? '' : row.se}:${row.a}:${row.lv}`;
  const native = nativeValues[id];
  // ponytail: Web-only stat tiers use ore value until catalog carries explicit values.
  if (!native) return oreValues[row.lv - 1];
  if (!variants[id]) return native[2];
  const [a, b] = [variants[id], native];
  const distance = (n, [min, max]) => Math.max(min - n, 0, n - max);
  const [min, max] = row.p[0];
  return (min === a[0] && max === a[1] ? a : min === b[0] && max === b[1] ? b :
    distance(value, a) <= distance(value, b) ? a : b)[2];
}

function extractQuote(rows, { type, series, slot, key, value, crystal, additive, extraValue } = {}) {
  if (extraValue !== undefined) {
    if (!int(extraValue, 0, 400000000) || !int(value, 0, Number.MAX_SAFE_INTEGER) || !int(crystal, 1, 10)) return null;
    const candidates = eligible(rows, type, series, slot, key).sort((a, b) => a.lv - b.lv);
    const row = candidates.find(r => value >= r.p[0][0] && value <= r.p[0][1]);
    if (!row) return null;
    const main = gearValue(row, value) + oreValues[crystal - 1];
    let score = main, rest = extraValue;
    for (const [threshold, weight] of [[2, .6], [1.5, .7], [1, .8], [.5, .9], [0, 1]]) {
      const segment = Math.max(0, rest - main * threshold);
      score += segment * weight;
      rest -= segment;
    }
    const grades = [...new Set(candidates.map(r => r.lv))];
    const values = grades.map(lv => oreValues[lv - 1]);
    const odds = Array(10).fill(0);
    const upper = values.findIndex(v => v > score);
    if (upper < 0) odds[grades.at(-1) - 1] = 1;
    else if (upper > 0) {
      const left = upper - 1, right = upper;
      const loNear = left > 0 ? .95 : 1, hiNear = right + 1 < grades.length ? .95 : 1;
      const lo = values[left] * loNear + (values[left - 1] ?? 0) * (1 - loNear);
      const hi = values[right] * hiNear + (values[right + 1] ?? 0) * (1 - hiNear);
      const p = (hi - score) / (hi - lo);
      odds[grades[left] - 1] = p * loNear;
      odds[grades[right] - 1] = (1 - p) * hiNear;
      if (loNear < 1) odds[grades[left - 1] - 1] = p * (1 - loNear);
      if (hiNear < 1) odds[grades[right + 1] - 1] = (1 - p) * (1 - hiNear);
    }
    return { fee: 5000, odds, tier: row.lv, series: slot % 2 ? null : series };
  }
  if (!TYPES.has(type) || !int(slot, 1, 6) || !int(value, 0, Number.MAX_SAFE_INTEGER) ||
      !int(crystal, 1, 10) || !int(additive, 0, 15)) return null;
  const row = eligible(rows, type, series, slot, key).filter(r => value >= r.p[0][0] && value <= r.p[0][1])
    .sort((a, b) => a.lv - b.lv)[0];
  if (!row) return null;
  const odds = Array(10).fill(0);
  odds[row.lv - 1] = Math.min(95, 45 + crystal * 4 + additive) / 100;
  return { fee: 5000, odds, tier: row.lv, series: slot % 2 ? null : series };
}

function socketQuote(rows, { type, series, gearLevel, slot, key, tier, crystal, additive } = {}) {
  if (!TYPES.has(type) || !int(series, 0, 4) || !int(gearLevel, 1, 10) || !int(slot, 1, 6) ||
      !int(tier, 1, 10) || !int(crystal, 1, 10) || !int(additive, 0, 15)) return null;
  const row = eligible(rows, type, series, slot, key).filter(r => r.lv <= Math.min(tier, gearLevel))
    .sort((a, b) => b.lv - a.lv)[0];
  if (!row) return null;
  const success = Math.min(95, Math.max(15, 65 + tier * 3 + crystal * 3 + additive - (slot - 1) * 10)) / 100;
  const percent = Math.min(100, 55 + crystal * 3 + additive);
  const value = row.p[0][0] + Math.floor((row.p[0][1] - row.p[0][0]) * percent / 100);
  return { fee: 10000, outcomes: [{ value, odds: success }, { value: null, odds: 1 - success }], series: slot % 2 ? null : series };
}

module.exports = { extractQuote, socketQuote };
