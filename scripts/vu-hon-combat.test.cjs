const test = require('node:test');
const assert = require('node:assert/strict');

test('Vũ Hồn: weapon, cast cost, missiles and damage at ranks 1 and 20', async t => {
  const { installVoCong, VoCongPack } = await import('../src/game/vocong.js');
  const { ItemDB, weaponKind } = await import('../src/game/itemdb.js');
  class W {}
  installVoCong(W);
  const P = { vc: new VoCongPack('', require('../assets/web/vocong/vocong.json')), skillDb: require('../assets/web/skill/skills.json').skills };
  ItemDB.by = new Map(require('../assets/web/item/items.json').items.map(i => [i.k, i]));
  ItemDB.goc = require('../assets/data/do-goc.json').items;
  t.mock.method(Math, 'random', () => 0.1);
  for (const [id, weapon, wrong, missile, costs] of [[1972, 81, 71, 449, [12, 20]], [1974, 71, 81, 452, [10, 10]]]) {
    for (const [index, lv] of [1, 20].entries()) {
      const hero = { skills: {}, equip: { Weapon: { k: `meleeweapon:${weapon}` } } };
      const player = { enh: { fire: 0, cold: 0, light: 0 }, elem: {}, elemMagic: {}, hoanMagic: {}, x: 0, y: 0, hp: 100, mp: 100, st: 100, cd: {}, buffs: new Map(), ar: 1000, dmg: [100, 100] };
      player.vsSeries = {};
      const w = Object.assign(new W(), { P, hero, player, time: 1, vcOpen: true, map: { key: 'test' }, riding: () => false });
      w.wk = weaponKind(hero);
      const s = w.skDef(id);
      assert.equal(w.wk, s.eqt);
      assert.match(w.skCan(id).why, /Chưa học/);
      hero.skills[id] = lv;
      assert.equal(w.skLv(id), lv);
      hero.equip.Weapon.k = `meleeweapon:${wrong}`;
      w.wk = weaponKind(hero);
      assert.equal(w.skCan(id).weapon, true);
      hero.equip.Weapon.k = `meleeweapon:${weapon}`;
      w.wk = weaponKind(hero);
      w.riding = () => true;
      assert.equal(w.skCan(id).horse, 1);
      w.riding = () => false;
      player.mp = costs[index] - 1;
      assert.equal(w.skCan(id).mp, true);
      player.mp = 100;
      assert.ok(w.skCan(id).ok);
      w.castPay(id, lv);
      assert.equal(player.mp, 100 - costs[index]);
      const target = { x: 100, y: 0, def: 0, series: s.series, res: { phys: 0, fire: 0, cold: 0, light: 0, poison: 0 } };
      w.fire(id, lv, { root: id, x: 0, y: 0, tgt: target, pt: [100, 0] });
      assert.ok(w.mis.some(m => m.d === P.vc.mi(missile)));
      target.x = 1;
      target.alive = true;
      target.radius = 5;
      w.mobs = [target];
      for (const hz of [18, 30, 60, 90, 120]) {
        let hits = 0;
        w.hit = (p, e, r) => { if (r.v > 0) hits++; };
        const m = { ...w.mis[0], hit: new Map() };
        for (let i = 0; i < 200 && !m.done; i++) w.misStep(m, 18 / hz);
        assert.equal(hits, id === 1972 ? 2 : 15, `skill ${id} lv ${lv} at ${hz} Hz`);
      }
      const attrs = Object.fromEntries(Object.entries(s.lv).map(([k, values]) => [k, values[lv - 1]]));
      assert.ok(w.skDamage(s, attrs, { id, root: id, lv }, target).v > 0);
    }
  }
});
