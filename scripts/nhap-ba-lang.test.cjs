'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { join } = require('../may-chu/nhap-ba-lang');

function fixture(id = 11, sex = 'm') {
  const series = [3, 4, 0, 1][id - 11];
  const h = { sex, series, lvl: 10, xp: 321, exp: 321, sp: 7, skillPoints: 7, zone: 53, x: 814, y: 527,
    fac: null, camp: 0, dpV: 4, skills: { 101: 2 } };
  const f = { id, key: 'demo' + id, series, camp: 3, rank: 90,
    minLevel: 10, sex: 'both', skills: [999] };
  const gan = { ok: true, zone: 53, role: 'nhap:' + id };
  return { h, f, gan };
}

for (const id of [11, 12, 13, 14]) {
  for (const sex of ['m', 'f']) {
    test(`Ba Lang: faction ${id}, ${sex}, level 10`, () => {
      const { h, f, gan } = fixture(id, sex);
      const before = structuredClone(h);
      const expected = { ...before, fac: id, facKey: f.key, series: f.series, camp: 3,
        rank: 90, dpV: before.dpV + 1, skills: {} };
      const joined = join(h, f, gan);
      assert.notStrictEqual(joined, h);
      assert.deepEqual(h, before);
      assert.deepEqual(joined, expected);
      const reloaded = JSON.parse(JSON.stringify(joined));
      assert.deepEqual(reloaded, expected);
      assert.throws(() => join(reloaded, f, gan), { code: 409 });
      assert.deepEqual(reloaded, expected);
    });
  }
}

for (const [reason, field, patch, code] of [
  ['wrong role', 'gan', { role: 'nhap:12' }, 403],
  ['wrong zone', 'gan', { zone: 52 }, 403],
  ['too far', 'gan', { ok: false }, 403],
  ['level 9', 'h', { lvl: 9 }, 400],
  ['missing series', 'h', { series: undefined }, 400],
  ['wrong series', 'h', { series: 4 }, 400],
  ['string series', 'h', { series: '3' }, 400],
  ['existing member with wrong series', 'h', { fac: 1, series: 4 }, 409],
  ['existing faction', 'h', { fac: 1 }, 409],
  ['existing camp', 'h', { camp: 2 }, 409],
  ['doiPhai', 'h', { doiPhai: true }, 409],
  ['empty faction skills', 'f', { skills: [] }, 500],
  ['disallowed sex', 'f', { sex: 'f' }, 400],
]) {
  test(`Ba Lang denies: ${reason}`, () => {
    const input = fixture();
    Object.assign(input[field], patch);
    const { h, f, gan } = input;
    const before = structuredClone(h);
    assert.throws(() => join(h, f, gan), { code });
    assert.deepEqual(h, before);
  });
}
