const assert = require('node:assert/strict');
const Module = require('node:module');
const file = require('node:path').resolve(process.cwd(), 'do.js');
const mod = new Module(file, module);
mod.filename = file;
mod.paths = Module._nodeModulePaths(process.cwd());
mod._compile(require('node:fs').readFileSync(file, 'utf8') + '\n;Object.assign(module.exports, { taoDo, monRuongXanh, CFG, BY_TYPE });', file);
const { taoDo, monRuongXanh, CFG, BY_TYPE, chuan, lam } = mod.exports;

function audit(item, source) {
  const { k, u: originalUid } = item;
  const affixes = structuredClone(item.d);
  assert.ok(Array.isArray(affixes), `${source} ${k}`);
  let h = { fac: 13, facKey: 'yangmen', lvl: 180, attr: { str: 300, dex: 300 }, skills: {}, books: [], equip: {}, bag: [] };
  chuan(h);
  assert.equal(h.bag.length, 0, source);
  assert.ok(!Object.values(h.equip).some(Boolean), source);
  h.bag.push({ ...item, x: 0, y: 0 });
  chuan(h);
  const u = originalUid ?? h.bag[0]?.u;
  assert.ok(u != null, `${source} ${k} uid`);

  function check(equipped, stage) {
    const msg = `${source} ${k} ${stage}`;
    assert.equal(h.bag.length, equipped ? 0 : 1, msg);
    assert.deepEqual(Object.keys(h.equip).filter(slot => h.equip[slot]), equipped ? ['Weapon'] : [], msg);
    const current = equipped ? h.equip.Weapon : h.bag[0];
    assert.equal(current?.k, k, msg);
    assert.equal(current.u, u, msg);
    assert.deepEqual(current.d, affixes, msg);
  }

  check(false, 'bag');
  lam(h, { act: 'mac', u, slot: 'Weapon' }, 'qa|0');
  check(true, 'equip');
  h = JSON.parse(JSON.stringify(h));
  chuan(h);
  check(true, 'equip reload');
  lam(h, { act: 'thao', slot: 'Weapon' }, 'qa|0');
  check(false, 'unequip');
  h = JSON.parse(JSON.stringify(h));
  chuan(h);
  check(false, 'unequip reload');
}

for (let cl = 1; cl <= 10; cl++) {
  const L = cl * CFG.capDo.chiaTren;
  const keys = [`meleeweapon:${30 + cl}`, `rangeweapon:${40 + cl}`];
  keys.forEach((k, t) => {
    assert.ok(CFG.loaiDo[t] > 0, `CFG.loaiDo[${t}]`);
    assert.ok(BY_TYPE[t]?.[cl]?.some(x => x.k === k), `BY_TYPE[${t}][${cl}] missing ${k}`);
  });
  for (const [name, draw] of Object.entries({ taoDo: () => taoDo(L, true, 0), monRuongXanh: () => monRuongXanh(L, 0) })) {
    const missing = new Set(keys);
    const source = `${name} cl=${cl} L=${L}`;
    let draws = 0;
    while (missing.size && draws < 100000) {
      draws++;
      const item = draw();
      if (!keys.includes(item?.k)) continue;
      audit(item, source);
      missing.delete(item.k);
    }
    assert.equal(missing.size, 0, `${source}: missing ${[...missing]} after ${draws} draws`);
    console.log(source, ...keys, 'OK', draws);
  }
}
