'use strict';

// Input: grep -ai wuhuntang settings/skills.txt | cut -f3-5,12,15,21-23,25,27,28,30-38,44-56,68,69
const { readFileSync } = require('node:fs');
const tiers = {
  10: [1972, 1974], 20: [1964, 1975], 30: [1976], 40: [1965, 1977],
  50: [1963, 1979], 60: [1980], 70: [1971, 1981, 1982],
};
const ids = Object.values(tiers).flat();
const skills = {};
const rows = readFileSync(0, 'utf8').replace(/\r?\n$/, '').split(/\r?\n/);
for (const [i, row] of rows.entries()) {
  const cells = row.split('\t');
  if (cells.length !== 35) throw new Error(`Row ${i + 1}: expected 35 columns, got ${cells.length}`);
  function integer(index) {
    const text = cells[index].trim();
    if (!/^[+-]?\d+$/.test(text) || !Number.isSafeInteger(Number(text))) {
      throw new Error(`Row ${i + 1}: invalid integer at index ${index}`);
    }
    return Number(text);
  }
  const id = integer(0);
  if (!ids.includes(id)) continue;
  if (skills[id]) throw new Error(`Duplicate ID ${id}`);
  const [attrib, style, eqt, horse, req, max, exp, series] = [1, 2, 31, 32, 29, 30, 33, 34].map(integer);
  if (exp !== 0 || max <= 0) throw new Error(`ID ${id}: expected exp=0 and max>0`);
  skills[id] = { id, attrib, style, eqt, horse, req, max, exp, series };
}
const missing = ids.filter(id => !skills[id]);
if (missing.length) throw new Error(`Missing IDs: ${missing.join(', ')}`);
const factions = [{ id: 11, key: 'wuhuntang', series: 3, camp: 3, skills: ids, tiers, books: {} }];
console.log(JSON.stringify({ factions, skills }));
