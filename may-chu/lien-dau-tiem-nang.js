const KEYS = ['str', 'dex', 'vit', 'eng'];

function uint(v, name) {
  if (!Number.isSafeInteger(v) || v < 0) throw new RangeError(`invalid ${name}`);
  return v;
}

function tiemNang(h, chr) {
  if (!h || typeof h !== 'object' || Array.isArray(h)) throw new RangeError('invalid hero');
  if (!Number.isSafeInteger(h.lvl) || h.lvl < 1) throw new RangeError('invalid lvl');
  if (!Number.isSafeInteger(h.series) || h.series < 0 || h.series > 4) throw new RangeError('invalid series');
  if (h.sex !== 'm' && h.sex !== 'f') throw new RangeError('invalid sex');
  if (!h.attr || typeof h.attr !== 'object' || Array.isArray(h.attr)) throw new RangeError('invalid attr');

  const sx = h.sex === 'm' ? 0 : 1;
  const base = Array.isArray(chr?.start) ? chr.start.find((r) => r && r.series === h.series && r.sex === sx) : null;
  if (!base || typeof base !== 'object') throw new RangeError('missing start');

  const start = {};
  const attr = {};
  let used = 0;
  for (const k of KEYS) {
    start[k] = uint(base[k], `start.${k}`);
    attr[k] = uint(h.attr[k] === undefined ? 0 : h.attr[k], `attr.${k}`);
    used += attr[k];
  }

  const bonus = h.tiemNangThem === undefined ? 0 : uint(h.tiemNangThem, 'tiemNangThem');
  const budget = 5 * (h.lvl - 1) + bonus;
  if (!Number.isSafeInteger(used) || !Number.isSafeInteger(budget) || used > budget) {
    throw new RangeError('attr over budget');
  }

  return { start, attr };
}

module.exports = { tiemNang };
