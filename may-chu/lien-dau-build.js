const DO = require('./do');
const { tiemNang } = require('./lien-dau-tiem-nang');
const DEFAULT_SK = require('../assets/web/skill/skills.json');

const HUA_SHAN = { id: 10, key: 'huashan', series: 2, skills: [1347, 1372], books: {} };
const isPlainObj = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const uint = (v, msg) => {
  if (!Number.isSafeInteger(v) || v < 0) throw new RangeError(msg);
  return v;
};

function hasBook(books, id) {
  if (Array.isArray(books)) return books.some((x) => Number(x) === id);
  if (isPlainObj(books)) return Boolean(books[String(id)]);
  return false;
}

function resolveFaction(h, SK) {
  const noFac = (h.fac === undefined || h.fac === null) && (h.facKey === undefined || h.facKey === null || h.facKey === '');
  if (noFac) return null;
  if (!Number.isSafeInteger(h.fac) || typeof h.facKey !== 'string' || !h.facKey) {
    throw new RangeError('invalid faction');
  }
  const list = Array.isArray(SK?.factions) ? [...SK.factions] : [];
  if (!list.some((f) => f && (f.id === HUA_SHAN.id || f.key === HUA_SHAN.key))) list.push(HUA_SHAN);
  const fac = list.find((f) => f && f.id === h.fac && f.key === h.facKey);
  if (!fac) throw new RangeError('unknown faction');
  if (h.series !== fac.series) throw new RangeError('faction series mismatch');
  if (h.lvl < 10) throw new RangeError('faction min lvl');
  return fac;
}

function validateSkills(h, fac, SK) {
  if (h.skills !== undefined && h.skills !== null && !isPlainObj(h.skills)) throw new RangeError('invalid skills');
  const raw = h.skills || {};
  const keys = Object.keys(raw);
  if (!fac) {
    if (keys.length > 0) throw new RangeError('skills without faction');
    return {};
  }
  const fSkills = new Set(Array.isArray(fac.skills) ? fac.skills.map(Number) : []);
  const fBooks = new Set(Object.values(fac.books || {}).flat().map(Number));
  const mt = h.mt === undefined ? 0 : uint(h.mt, 'invalid mt');
  const knTang = h.knTang === undefined ? 0 : uint(h.knTang, 'invalid knTang');
  if (knTang > 1000000) throw new RangeError('invalid knTang');
  if (h.skMin !== undefined && h.skMin !== null && !isPlainObj(h.skMin)) throw new RangeError('invalid skMin');
  const rawMin = h.skMin || {};

  const skills = {};
  const skMin = {};
  let spent = 0;
  for (const k of keys) {
    const id = Number(k);
    if (!Number.isSafeInteger(id) || id <= 0 || String(id) !== k) throw new RangeError('invalid skill id');
    const lv = raw[k];
    if (!Number.isSafeInteger(lv) || lv < 1) throw new RangeError('invalid skill level');
    const cat = SK?.skills?.[k];
    if (!cat) throw new RangeError('unknown skill');
    if (lv > (cat.max || 20)) throw new RangeError('skill over max');
    const inBook = fBooks.has(id);
    if (!fSkills.has(id) && !inBook) throw new RangeError('skill not in faction');
    if (inBook && !hasBook(h.books, id)) throw new RangeError('missing skill book');

    skills[k] = lv;
    if (!DO.laLuyen(id)) {
      const m = rawMin[k];
      const minV = Number.isSafeInteger(m) && m >= 0 && m <= lv ? m : 0;
      if (minV > 0) skMin[k] = minV;
      spent += lv - minV;
    }
  }
  if (spent > h.lvl - 1 + mt + knTang) throw new RangeError('skills over budget');

  const copy = { lvl: h.lvl, fac: fac.id, facKey: fac.key, skills: { ...skills }, skMin, books: [...fBooks].filter(id => hasBook(h.books,id)) };
  DO.hamChieu(copy);
  if (Object.keys(copy.skills).length !== keys.length) throw new RangeError('skill clamped');
  for (const k of keys) {
    if (copy.skills[k] !== skills[k]) throw new RangeError('skill clamped');
  }
  return skills;
}

function buildThiDau(h, chr, SK = DEFAULT_SK) {
  const { start, attr } = tiemNang(h, chr);
  if (typeof h.name !== 'string' || !h.name.trim()) throw new RangeError('invalid name');
  if (h.equip !== undefined && h.equip !== null && !isPlainObj(h.equip)) throw new RangeError('invalid equip');
  if (h.looks !== undefined && h.looks !== null && !isPlainObj(h.looks)) throw new RangeError('invalid looks');
  const fac = resolveFaction(h, SK);
  const skills = validateSkills(h, fac, SK);
  return {
    name: h.name,
    lvl: h.lvl,
    sex: h.sex,
    series: h.series,
    fac: fac ? fac.id : null,
    facKey: fac ? fac.key : '',
    start,
    attr,
    skills,
    equip: h.equip ? structuredClone(h.equip) : {},
    looks: h.looks ? structuredClone(h.looks) : {},
    rideOff: h.rideOff === true,
  };
}

module.exports = { buildThiDau };
