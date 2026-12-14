'use strict';

const fs = require('node:fs');
const path = require('node:path');
const D = require('./du-lieu');
const { vn, lucCua, sangNgay } = require('./gio-vn');

const thuTu = (a, b) => b.lvl - a.lvl || b.exp - a.exp || a.name.localeCompare(b.name);
const ky = (now = Date.now()) => {
  const { ngay, thu } = vn(now);
  const start = thu === 6 ? ngay : sangNgay(ngay, -((thu + 1) % 7));
  return { id: start, start: lucCua(start, '00:00'), claimEnd: lucCua(sangNgay(start, 2), '00:00'), expire: lucCua(sangNgay(start, 7), '00:00') };
};
const duongDan = (id) => {
  if (typeof id !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(id) || new Date(`${id}T00:00:00Z`).toISOString().slice(0, 10) !== id) throw new TypeError('Invalid cycle id');
  return path.join(D.ROOT, 'phi-phong-top', `${id}.json`);
};
const doc = (id) => {
  const file = duongDan(id);
  try { return { exists: true, snapshot: JSON.parse(fs.readFileSync(file, 'utf8')) }; }
  catch (e) { if (e.code === 'ENOENT') return { exists: false, snapshot: null }; throw e; }
};
const tick = (now = Date.now()) => {
  const { thu, phut } = vn(now);
  if (thu !== 6 || phut !== 0) return null;
  const cycle = ky(now), file = duongDan(cycle.id);
  if (fs.existsSync(file)) return doc(cycle.id);
  const ranked = [];
  for (const tk of D.dsTk()) {
    if (!tk || tk.admin) continue;
    (tk.nv || []).forEach((h, slot) => {
      if (h && h.name) ranked.push({ tk: tk.ten, slot, name: h.name, created: h.created, accountCreated: tk.tao, lvl: h.lvl | 0, exp: Math.max(0, +h.exp || 0) });
    });
  }
  ranked.sort(thuTu);
  const snapshot = { ...cycle, winner: ranked[0] || null };
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const tmp = `${file}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(tmp, JSON.stringify(snapshot), { flag: 'wx', mode: 0o600 });
    fs.renameSync(tmp, file);
  } catch (e) {
    try { fs.unlinkSync(tmp); } catch {}
    throw e;
  }
  return { exists: true, snapshot };
};

const trangThai = (tk, slot, now = Date.now()) => {
  const cycle = ky(now);
  if (now < cycle.start || now >= cycle.claimEnd) return { state: 'closed' };
  const { exists, snapshot } = doc(cycle.id);
  if (!exists || !snapshot.winner) return { state: 'missing' };
  const h = tk && Array.isArray(tk.nv) ? tk.nv[slot] : null;
  if (!tk || tk.admin || !h || !Number.isSafeInteger(slot) || slot < 0 ||
      !Number.isSafeInteger(tk.tao) || tk.tao <= 0 || !Number.isSafeInteger(h.created) || h.created <= 0) return { state: 'not-winner' };
  const winner = snapshot.winner;
  if (winner.tk !== tk.ten || winner.slot !== slot || winner.name !== h.name ||
      winner.created !== h.created || winner.accountCreated !== tk.tao) return { state: 'not-winner' };
  if (h.phiPhongTop === cycle.id) return { state: 'claimed' };
  return { state: 'eligible', expire: cycle.expire };
};

module.exports = { tick, ky, doc, trangThai };
