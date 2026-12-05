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

function extractQuote(rows, { type, series, slot, key, value, crystal, additive } = {}) {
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
  if (!TYPES.has(type) || !int(series, 0, 4) || !int(gearLevel, 1, 10) || !int(slot, 1, 5) ||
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
