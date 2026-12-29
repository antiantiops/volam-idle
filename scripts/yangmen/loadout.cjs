const assert = require('node:assert/strict');
const path = require('node:path');
const { napDuLieu } = require(path.resolve('may-chu/lien-dau-du-lieu.js'));
const DX = require(path.resolve('assets/data/dong-xanh.json'));

const cases = [
  [42, 'rangeweapon', [1766, 1780, 1783]],
  [43, 'meleeweapon', [1767, 1781, 1784]],
];

async function run() {
  const { heroBot } = await import(path.resolve('src/game/tkbot.js'));
  const { P, World, map, zone } = await napDuLieu();
  const { tiers, books } = P.factions.find(f => f.id === 13);
  for (const L of [10, 89, 90, 120, 150]) {
    const legal = new Set([tiers, books].flatMap(table => Object.entries(table)
      .filter(([level]) => Number(level) <= L).flatMap(([, ids]) => ids)).map(Number));
    for (const [seed, weapon, skills] of cases) for (const sex of ['m', 'f']) {
      const label = `seed ${seed}, ${sex}, L${L}`;
      const main = skills[L >= 150 ? 2 : L >= 90 ? 1 : 0];
      const h = heroBot(P, DX, 'yangmen', sex, L, seed);
      assert.equal(h.fac, 13, label);
      assert.match(h.equip.Weapon.k, weapon === 'rangeweapon' ? /^rangeweapon:(4[1-9]|50)$/ : /^meleeweapon:(3[1-9]|40)$/, label);
      assert.equal(h.auto.danh.chieu, main, label);
      assert.ok(h.skills[main] > 0, `${label}: missing ${main}`);
      assert.ok(!Object.hasOwn(h.skills, 1770), `${label}: bot learned 1770`);
      for (const id of Object.keys(h.skills)) assert.ok(legal.has(Number(id)), `${label}: illegal skill ${id}`);

      const w = new World(P, map, zone, structuredClone(h), { at: [1176, 1344], suKien: true });
      w.auto = true;
      w.player.manual = false;
      w.player.mp = 10000;
      assert.ok(w.skCan(main).ok, `${label}: cannot cast ${main}`);
      assert.equal(w.atkPlan().id, main, label);
      if (L === 150) {
        w.hero.skills[1770] = 1;
        w.hero.looks.horse = 1;
        w.hero.rideOff = true;
        assert.equal(w.skCan(1770, false).horse, 2, `${label}: horse required`);
        w.hero.rideOff = false;
        assert.ok(w.skCan(1770, false).ok, `${label}: cannot cast 1770 mounted`);
      }
    }
  }
  console.log('Yangmen loadout: 20 cases passed');
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
