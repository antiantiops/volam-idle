// node - < ../web/scripts/yangmen/party.cjs (cwd /game/may-chu)
'use strict';
const assert = require('node:assert/strict');
const load = require('node:module').createRequire(process.cwd() + '/party.cjs');
const saved = new Map();
function stub(path, exports) {
  const id = load.resolve(path);
  saved.set(id, require.cache[id]);
  require.cache[id] = { id, filename: id, loaded: true, exports };
}
let handler, nv, sender, target, side;
try {
  stub('./ws', {
    nhan(event, fn) { if (event === 'buaDoi') handler = fn; },
    cua: tk => tk === 'b' ? target : undefined
  });
  stub('./the-gioi', {
    dangChoi: tk => tk === 'a' ? sender : target,
    timTen: name => name === 'Ally' ? 'b' : undefined
  });
  stub('./du-lieu', { docTk: tk => tk === 'a' ? { nv: [nv] } : undefined });
  stub('./do.js', { NOI: { ZONES: new Map(), FARM: new Set() } });
  stub('./tong-kim.js', { pheCua: tk => tk === 'a' ? 1 : side });
  stub('./loi-dai.js', { cpCua: () => 0 });
  stub('./khu-bang.js', { cungBan: () => true });
  load('./to-doi.js');
  assert.equal(typeof handler, 'function', 'missing buaDoi handler');

  function check(label, opts = {}) {
    const sent = [];
    const kn = { ten: 'a', zone: 10, chung: true };
    nv = { fac: 13, facKey: 'yangmen', lvl: 50, skills: { 1773: 2 }, ...opts.nv };
    sender = opts.offlineSender ? null : { name: 'Caster', o: 0, zone: 10 };
    target = opts.offlineTarget ? null : { ten: 'b', name: 'Ally', zone: 10, chung: true, gui: msg => sent.push(msg), ...opts.target };
    side = opts.side === undefined ? 1 : opts.side;
    handler(kn, { id: 1773, lv: 2, ten: 'Ally', ...opts.msg });
    assert.deepEqual(sent, opts.allowed ? [{ t: 'buaDoi', tu: 'Caster', id: 1773, lv: 2 }] : [], label);
  }
  check('single same-side ally', { allowed: true });
  check('wrong faction', { nv: { fac: 11 } });
  check('wrong faction key', { nv: { facKey: 'wuhuntang' } });
  check('underlevel', { nv: { lvl: 1 } });
  check('excess rank', { msg: { lv: 8 } });
  check('unlearned', { nv: { skills: {} } });
  check('array only', { msg: { ten: undefined, ds: ['Ally'] } });
  check('array with name', { msg: { ds: ['Ally'] } });
  check('opposing side', { side: 2 });
  check('no active side', { side: null });
  check('other zone', { target: { zone: 11 } });
  check('sender offline', { offlineSender: true });
  check('ally offline', { offlineTarget: true });
  console.log('1773 buaDoi OK');
} finally {
  for (const [id, original] of saved) {
    if (original) require.cache[id] = original;
    else delete require.cache[id];
  }
}
