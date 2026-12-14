'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ppt-regression-'));
process.env.VL_DU_LIEU = root;
const realNow = Date.now;
let now = Date.parse('2026-12-18T17:00:00Z');
Date.now = () => now;

try {
  const D = require('../may-chu/du-lieu');
  const PPT = require('../may-chu/phi-phong-top');
  const TG = require('../may-chu/the-gioi');
  const winner = { ten: 'winner', tao: 1, nv: [{ name: 'hero', created: 2, lvl: 10, exp: 5, looks: { mantle: 1 } }] };
  const viewer = { ten: 'viewer', tao: 3, nv: [{ name: 'watcher', created: 4, lvl: 1, exp: 1, looks: { mantle: 1 } }] };
  D.ghiTk(winner);
  D.ghiTk(viewer);
  const cycle = PPT.ky(now);
  PPT.tick(cycle.start + 60_000);
  assert.equal(PPT.doc(cycle.id).exists, false);
  PPT.tick();
  assert.equal(PPT.doc(cycle.id).snapshot.winner.tk, winner.ten);

  assert.equal(PPT.trangThai(winner, 0, now).state, 'eligible');
  assert.equal(PPT.trangThai(viewer, 0, now).state, 'not-winner');
  assert.equal(PPT.trangThai({ ...winner, ten: 'impostor' }, 0, now).state, 'not-winner');
  assert.equal(PPT.trangThai({ ...winner, tao: 99 }, 0, now).state, 'not-winner');

  const sunday = Date.parse('2026-12-20T12:00:00Z');
  assert.equal(PPT.trangThai(winner, 0, sunday).state, 'eligible');
  const monday = Date.parse('2026-12-21T12:00:00Z');
  assert.equal(PPT.trangThai(winner, 0, monday).state, 'closed');

  winner.nv[0].phiPhongTop = cycle.id;
  D.ghiTk(winner);
  const saved = D.docTk(winner.ten);
  assert.equal(PPT.trangThai(saved, 0, now).state, 'claimed');
  const pulse = (tk, mantle) => TG.nhip(tk, { o: 0, s: { zone: 53, look: { mantle }, tr: [[now, 6291, 4149, 0, 'stand', 0]] } });
  now = cycle.expire - 1;
  pulse(viewer, 9);
  const self = pulse(saved, 1);
  assert.equal(self.phiPhongTopExpire, cycle.expire);
  assert.notEqual(self.ai.find(x => x.name === 'watcher').look.mantle, 9);
  const remote = () => pulse(viewer, 1).ai.find(x => x.name === 'hero');
  assert.equal(remote().look.mantle, 9);
  assert.equal('phiPhongTopExpire' in remote(), false);
  now++;
  assert.equal(remote().look.mantle, 1);
  assert.equal(pulse(saved, 1).phiPhongTopExpire, 0);
  assert.deepEqual(saved, winner);
  console.log('PASS weekly snapshot, identity, claim window, projection and expiry');
} finally {
  Date.now = realNow;
  fs.rmSync(root, { recursive: true, force: true });
}
