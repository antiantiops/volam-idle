import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import { itemTipHtml } from '../src/game/itemtip.js';

const require = createRequire(import.meta.url);
const dataRoot = await fs.mkdtemp('/tmp/phi-phong-native-');
process.env.VL_DU_LIEU = dataRoot;
test.after(() => fs.rmdir(dataRoot));
globalThis.fetch = async (p) => {
  try {
    return new Response(await fs.readFile(new URL(`../${p}`, import.meta.url)));
  } catch (e) {
    if (e.code === 'ENOENT') return new Response('', { status: 404 });
    throw e;
  }
};

const { ItemDB, equipStats } = await import('../src/game/itemdb.js');
const { capChieuTrangBi } = await import('../src/game/rules.js');
await ItemDB.load();
const D = require('../may-chu/do');
const hero = () => ({ name: 'synthetic', uN: 1, bag: [], equip: {} });

test('native ItemDB applies only verified fixed stats from equipped gear', () => {
  const stats = (key, extra = {}) => equipStats({ equip: { Mantle: { k: key, ...extra } } });
  const none = equipStats(hero());
  assert.deepEqual(stats('cape:09'), none);
  assert.deepEqual(stats('mantle:platinum:3483'), none);
  assert.deepEqual(stats('mantle:platinum:3477', { ben: 0 }), none);
  assert.equal(ItemDB.by.has('mantle:platinum:765'), false);
  assert.equal(stats('mantle:normal:2').def, 50);
  assert.equal(ItemDB.base('mantle:normal:2').str, 30);
  assert.deepEqual(ItemDB.base('mantle:normal:2').base.find(([k]) => k === 'durability_v'), ['durability_v', 15]);
  const gold = stats('mantle:gold:3483');
  assert.deepEqual([gold.ignoreDef, gold.skillEnhance, gold.life], [1, 70, 0]);
  const p = stats('mantle:platinum:3477');
  assert.deepEqual([p.life, p.mana, p.lifePct, p.manaPct, p.skillEnhance], [2016, 840, 35, 35, 108]);
});

test('seven native platinum capes keep level-zero stats and never leak outside Mantle', () => {
  const none = equipStats(hero());
  const rows = Object.entries(ItemDB.goc).filter(([, x]) => x.platinumMantle);
  assert.equal(rows.length, 7);
  const exception = 'mantle:platinum:5296';
  assert.ok(rows.some(([key]) => key === exception));
  for (const [key] of rows) {
    const item = { k: key };
    const actual = equipStats({ equip: { Mantle: item } });
    assert.deepEqual(
      [actual.life, actual.mana, actual.skillEnhance, actual.allSkill, actual.mantleHeavyRate],
      key === exception ? [360, 0, 18, 0, 0] : [720, 0, 18, 1, 3],
    );
    assert.deepEqual(equipStats({ equip: { Mantle: { ...item, mantleLevel: 10 } } }), actual);
    assert.deepEqual(equipStats({ equip: { Mantle: { ...item, ben: 0 } } }), none);
    assert.deepEqual(equipStats({ equip: { Armor: item } }), none);
  }
});

test('Phi Phong mantle roll stays bounded and valid through server normalization', () => {
  const key = 'mantle:gold:3483', none = equipStats(hero());
  const wearer = (item, slot = 'Mantle') => equipStats({ equip: { [slot]: item } });
  const valid = { k: key, mantleRoll: { life: 500, mana: 1350 } };
  const base = wearer({ k: key }), rolled = wearer(valid);
  assert.deepEqual([rolled.life - base.life, rolled.mana - base.mana], [500, 1350]);
  assert.deepEqual(ItemDB.base(key).green, undefined);
  assert.equal(ItemDB.base(key).gold.some(([stat]) => stat === 'lifemax_v' || stat === 'manamax_v'), false);
  for (const [mantleRoll, expected] of [
    [{ life: 499, mana: 1350 }, [0, 1350]], [{ life: 500, mana: 1351 }, [500, 0]],
    [{ life: '500', mana: 1350 }, [0, 1350]], [{ life: 500, mana: '1350' }, [500, 0]],
  ]) {
    const stats = wearer({ k: key, mantleRoll });
    assert.deepEqual([stats.life - base.life, stats.mana - base.mana], expected);
  }
  assert.deepEqual(wearer(valid, 'Armor'), { ...base, mantleHeavyRate: 0 });
  assert.deepEqual(wearer({ ...valid, ben: 0 }), none);
  const platinum = wearer({ k: 'mantle:platinum:3477' });
  assert.deepEqual(wearer({ k: 'mantle:platinum:3477', mantleRoll: valid.mantleRoll }), platinum);

  const h = hero();
  h.bag.push({ u: 1, ...valid, x: 0, y: 0 });
  D.chuan(h);
  let item = h.bag[0];
  assert.deepEqual(item.mantleRoll, valid.mantleRoll);
  h.equip.Mantle = item;
  D.chuan(h);
  assert.deepEqual(h.equip.Mantle.mantleRoll, valid.mantleRoll);
  let roundTrip = JSON.parse(JSON.stringify(h));
  D.chuan(roundTrip);
  assert.deepEqual(roundTrip.equip.Mantle.mantleRoll, valid.mantleRoll);
  const afterEquip = equipStats(roundTrip);
  assert.deepEqual([afterEquip.life - base.life, afterEquip.mana - base.mana], [500, 1350]);
  D.lam(roundTrip, { act: 'thao', slot: 'Mantle' }, 'test');
  D.chuan(roundTrip);
  assert.equal(roundTrip.equip.Mantle, undefined);
  assert.ok(roundTrip.bag.some((x) => x.mantleRoll && x.mantleRoll.life === 500 && x.mantleRoll.mana === 1350));
  const afterUnequip = equipStats(roundTrip);
  assert.deepEqual([afterUnequip.life, afterUnequip.mana], [none.life, none.mana]);

  assert.equal(wearer({ k: key }).mantleHeavyRate, 5);
  assert.equal(wearer({ k: 'mantle:platinum:3477' }).mantleHeavyRate, 4);
  assert.equal(wearer({ k: 'mantle:platinum:3480' }).mantleHeavyRate, 0);
  assert.equal(wearer({ k: 'mantle:platinum:4835' }).mantleHeavyRate, 3);
  assert.equal(wearer({ k: 'mantle:platinum:5296' }).mantleHeavyRate, 0);
  assert.equal(wearer({ k: key, het: 1 }).mantleHeavyRate, 0);
  assert.equal(wearer({ k: key, het: 'broken' }).mantleHeavyRate, 0);
  assert.equal(wearer({ k: key, het: Date.now() + 60_000 }).mantleHeavyRate, 5);
  assert.equal(wearer({}).mantleHeavyRate, 0);

  const bad = hero();
  bad.bag.push({ u: 1, k: key, mantleRoll: { life: 499, mana: 1350 }, x: 0, y: 0 });
  D.chuan(bad);
  assert.deepEqual(bad.bag[0].mantleRoll, { mana: 1350 });
  const legacy = hero();
  legacy.bag.push({ u: 1, k: key, x: 0, y: 0 });
  D.chuan(legacy);
  assert.equal(legacy.bag[0].mantleRoll, undefined);
});

test('Phi Phong adds gold +1/+2 and normal +1/+2/+3 to learned skills only', () => {
  const key = 'mantle:gold:3483', skill = { lv: { damage: Array(20).fill(1) } };
  assert.deepEqual(ItemDB.base(key).mantleRoll.allSkill, [1, 2]);
  const cap = (roll, slot = 'Mantle', ben) => {
    const item = { k: key, mantleRoll: roll };
    if (ben !== undefined) item.ben = ben;
    const eq = equipStats({ equip: { [slot]: item } });
    return capChieuTrangBi(skill, 103, 4, 0, eq);
  };
  for (const bonus of [1, 2]) assert.equal(cap({ allSkill: bonus }), 4 + bonus);
  for (const bonus of [1, 2, 3]) {
    const eq = equipStats({ equip: { Mantle: { k: `mantle:normal:${bonus + 1}` } } });
    assert.equal(capChieuTrangBi(skill, 103, 4, 0, eq), 4 + bonus);
    assert.equal(capChieuTrangBi(skill, 103, 0, 0, eq), 0);
  }
  assert.equal(cap({ allSkill: 2 }, 'Armor'), 4);
  assert.equal(cap({ allSkill: 2 }, 'Mantle', 0), 4);
  for (const bonus of ['2', 0, -1, 3, 4]) assert.equal(cap({ allSkill: bonus }), 4);
  const eq = equipStats({ equip: { Mantle: { k: key, mantleRoll: { allSkill: 2 } } } });
  assert.equal(capChieuTrangBi(skill, 103, 0, 0, eq), 0);
});

test('server wears and removes native Mantle; rejects grant until enabled', () => {
  const h = hero(), key = 'mantle:gold:3483';
  h.bag.push({ u: 1, k: key, x: 0, y: 0 });
  D.lam(h, { act: 'mac', slot: 'Mantle', u: 1 }, 'test');
  assert.equal(h.equip.Mantle.k, key);
  D.chuan(h);
  assert.equal(h.looks.mantle, 9);
  D.lam(h, { act: 'thao', slot: 'Mantle' }, 'test');
  assert.equal(h.equip.Mantle, undefined);
  assert.ok(h.bag.some((x) => x.k === key));
  const before = structuredClone(h.bag);
  for (const k of [key, 'mantle:platinum:765']) {
    assert.throws(() => D.taoQua(h, { mon: [{ k, n: 1 }] }), /Không có món/);
    assert.deepEqual(h.bag, before);
  }
  const rolled = hero();
  rolled.bag.push({ u: 1, k: key, mantleRoll: { allSkill: 2 }, x: 0, y: 0 });
  D.chuan(rolled);
  assert.deepEqual(rolled.bag[0].mantleRoll, { allSkill: 2 });
  const invalidRoll = hero();
  invalidRoll.bag.push({ u: 1, k: key, mantleRoll: { allSkill: 3 }, x: 0, y: 0 });
  D.chuan(invalidRoll);
  assert.equal(invalidRoll.bag[0].mantleRoll, undefined);
});

test('native Phi Phong tooltip renders only valid saved rolls; preview stays explicit', () => {
  const T = {
    colors: { White: [255, 255, 255], Gold: [255, 215, 0], DBlue: [17, 34, 51] },
    magic: { lifemax_v: 'Sinh lực: #d1+', manamax_v: 'Nội lực: #d1+', allskill_v: 'Tất cả kỹ năng: #d1+ cấp' },
  };
  const h = { equip: {} }, key = 'mantle:gold:3483';
  const saved = itemTipHtml(T, { k: key, mantleRoll: { life: 500, mana: 1350, allSkill: 2 } }, h);
  assert.match(saved, /Sinh lực: \+500/);
  assert.match(saved, /Nội lực: \+1350/);
  assert.match(saved, /Tất cả kỹ năng: \+2 cấp/);
  for (const mantleRoll of [undefined, { life: 499, mana: '1350', allSkill: 3 }]) {
    assert.doesNotMatch(itemTipHtml(T, { k: key, mantleRoll }, h), /Sinh lực:|Nội lực:|Tất cả kỹ năng:/);
  }
  const preview = itemTipHtml(T, { k: key }, h, { mantleCatalogPreview: true });
  assert.match(preview, /Sinh lực: \+500 ~ \+1350/);
  assert.match(preview, /Nội lực: \+500 ~ \+1350/);
  assert.match(preview, /Tất cả kỹ năng: \+1 ~ \+2 cấp/);
  const normal = itemTipHtml(T, { k: 'mantle:normal:4' }, h, { mantleCatalogPreview: true });
  assert.match(normal, /Tất cả kỹ năng: \+3 cấp/);
  assert.doesNotMatch(normal, /Tất cả kỹ năng: \+1 ~ \+2 cấp/);
  assert.match(saved, /rgb\(255,215,0\)[^>]*>Tất cả kỹ năng: \+2 cấp/);
  const broken = itemTipHtml(T, { k: key, ben: 0, mantleRoll: { allSkill: 2 } }, h);
  assert.match(broken, /rgb\(17,34,51\)[^>]*>Tất cả kỹ năng: \+2 cấp/);
  assert.match(itemTipHtml(T, { k: 'mantle:gold:3483' }, h), /Tỷ lệ trọng kích: \+5%/);
  assert.match(itemTipHtml(T, { k: 'mantle:platinum:4835' }, h), /Tỷ lệ trọng kích: \+3%/);
  assert.doesNotMatch(itemTipHtml(T, { k: 'mantle:platinum:5296' }, h), /Tỷ lệ trọng kích:/);
});

test('native Mantle rescue casts live buff once at strict threshold with player cooldown', async () => {
  const { VoCongPack, installVoCong } = await import('../src/game/vocong.js');
  const originalFetch = globalThis.fetch;
  const { execFileSync } = await import('node:child_process');
  try {
    globalThis.fetch = async (path) => {
      const response = await originalFetch(path);
      if (path === 'assets/web/vocong/vocong.json' && response.status === 404) return new Response(execFileSync('git', ['show', 'HEAD:assets/web/vocong/vocong.json'], { cwd: new URL('../', import.meta.url) }));
      return response;
    };
    const vc = await VoCongPack.load();
    class RescueWorld { constructor() { this.P = { vc, skillDb: {} }; this.hero = { sex: 'm', skills: {}, equip: { Mantle: { k: 'mantle:gold:3484' } } }; this.player = { hp: 20, buffs: new Map() }; this.time = 100; } text() {} refreshStats() {} }
    installVoCong(RescueWorld);
    const world = new RescueWorld();
    const random = Math.random;
    try {
      Math.random = () => 0.35;
      assert.equal(world.trigMantleRescue(25, 20, 25), false);
      Math.random = () => 0.349;
      assert.equal(world.trigMantleRescue(25, 20, 25), true);
      const buff = world.player.buffs.get(993);
      assert.ok(buff);
      assert.equal(buff.until, world.time + 3);
      assert.deepEqual(buff.attrs.block_rate, [100, 54, 0]);
      assert.equal(world.player.cd[993], world.time + 1080 / 18);
      assert.equal(world.player.cdLen[993], 1080 / 18);
      assert.equal(world.trigMantleRescue(25, 20, 25), false);
      assert.equal(world.player.trigCd, undefined);
      for (const [gear, level, wait, rate, active] of [
        ...[['3470', 1, 90, 20], ['3472', 2, 80, 25], ['3475', 3, 70, 30], ...['3478', '3481', '3484', '3487', '3490'].map(id => [id, 4, 60, 35])].map(([gear, level, wait, rate]) => [gear, level, wait, rate, 993]),
        ['3468', 1, 90, 20, 997], ['3469', 2, 80, 25, 997], ['3471', 3, 70, 30, 997], ['3483', 4, 60, 35, 997],
        ['3473', 1, 90, 20, 998], ['3476', 2, 80, 25, 998], ['3479', 3, 70, 30, 998], ...['3482', '3485', '3488', '3491'].map(id => [id, 4, 60, 35, 998]),
      ]) {
        const w = new RescueWorld();
        w.hero.equip.Mantle.k = `mantle:gold:${gear}`;
        w.hero.skills = { 995: 9, 998: 9, 999: 8 };
        assert.equal(w.skLv(995), 0);
        assert.equal(w.skLv(998), 0);
        assert.equal(w.skLv('999'), 0);
        Math.random = () => rate / 100;
        assert.equal(w.trigMantleRescue(25, 20, 25), false, `${gear}: exact ${rate}% fails`);
        assert.equal(w.player.buffs.has(active), false);
        Math.random = () => (rate - 0.001) / 100;
        assert.equal(w.trigMantleRescue(25, 20, 25), true, `${gear}: below ${rate}% succeeds`);
        const state = w.player.buffs.get(active);
        assert.equal(state.lv, level);
        if (active === 993) assert.deepEqual(state.attrs.block_rate, [100, 54, 0]);
        else if (active === 997) assert.deepEqual(state.attrs.allskill_v, [1, 72, 995]);
        else assert.deepEqual(state.attrs.enhancehit_rate, [100, 72, 0]);
        assert.equal(state.until, w.time + (active === 993 ? 3 : 4));
        assert.equal(w.player.cd[active], w.time + wait);
        assert.equal(w.player.cdLen[active], wait);
        assert.equal(w.skLv('995'), active === 997 ? 1 : 0);
        assert.equal(w.skLv(998), 0);
        assert.equal(w.skLv('999'), 0);
        Math.random = () => { assert.fail('cooldown must block before RNG'); };
        assert.equal(w.trigMantleRescue(25, 20, 25), false);
        w.time = state.until;
        assert.equal(w.skLv(995), 0);
        assert.equal(w.skLv('998'), 0);
        assert.equal(w.skLv(999), 0);
        assert.deepEqual(w.hero.skills, { 995: 9, 998: 9, 999: 8 });
        assert.equal(w.player.trigCd, undefined);
      }
      for (const mantle of [{ k: 'mantle:gold:9999' }, { k: 'mantle:gold:3468', ben: 0 }]) {
        const w = new RescueWorld(); w.hero.equip.Mantle = mantle;
        Math.random = () => { assert.fail('invalid gear must block before RNG'); };
        assert.equal(w.trigMantleRescue(25, 20, 25), false);
      }
      const wrongSlot = new RescueWorld(); wrongSlot.hero.equip = { Armor: { k: 'mantle:gold:3468' } };
      Math.random = () => { assert.fail('wrong slot must block before RNG'); };
      assert.equal(wrongSlot.trigMantleRescue(25, 20, 25), false);
      for (const [before, after, threshold] of [[24, 20, 25], [25, 25, 25], [25, 0, 25], [NaN, 20, 25], [25, NaN, 25]]) {
        const w = new RescueWorld(); w.player.hp = after;
        assert.equal(w.trigMantleRescue(before, after, threshold), false);
      }
      const wrong = new RescueWorld(); wrong.hero.equip = { Armor: wrong.hero.equip.Mantle, Mantle: { k: 'mantle:gold:3466' } };
      assert.equal(wrong.trigMantleRescue(25, 20, 25), false);
      const missing = new RescueWorld(); missing.hero.equip = {};
      assert.equal(missing.trigMantleRescue(25, 20, 25), false);
      const broken = new RescueWorld(); broken.hero.equip.Mantle.ben = 0;
      assert.equal(broken.trigMantleRescue(25, 20, 25), false);
      const mismatch = new RescueWorld(); mismatch.player.hp = 19;
      assert.equal(mismatch.trigMantleRescue(25, 20, 25), false);
      const cooldown = new RescueWorld(); cooldown.player.cd = { 993: 101 };
      Math.random = () => { assert.fail('cooldown must block before RNG'); };
      assert.equal(cooldown.trigMantleRescue(25, 20, 25), false);
      delete cooldown.hero.equip.Mantle;
      assert.equal(cooldown.trigMantleRescue(25, 20, 25), false);
      cooldown.hero.equip.Mantle = { k: 'mantle:gold:3484' };
      assert.equal(cooldown.trigMantleRescue(25, 20, 25), false);
      assert.equal(cooldown.player.cd[993], 101);
      const failed = new RescueWorld(); failed.trigCast = () => {};
      Math.random = () => 0;
      assert.equal(failed.trigMantleRescue(25, 20, 25), false);
      assert.equal(failed.player.cd, undefined);
      assert.equal(failed.player.trigCd, undefined);
    } finally { Math.random = random; }
  } finally { globalThis.fetch = originalFetch; }
});

test('native World mob hit applies Mantle rescue only from this skill fatal rate after base damage', async () => {
  const { World } = await import('../src/game/world.js');
  const { VoCongPack, skillB } = await import('../src/game/vocong.js');
  const { heroStats } = await import('../src/game/rules.js');
  const originalFetch = globalThis.fetch;
  const originalRandom = Math.random;
  const { execFileSync } = await import('node:child_process');
  try {
    globalThis.fetch = async (path) => {
      const response = await originalFetch(path);
      if (path === 'assets/web/vocong/vocong.json' && response.status === 404) return new Response(execFileSync('git', ['show', 'HEAD:assets/web/vocong/vocong.json'], { cwd: new URL('../', import.meta.url) }));
      return response;
    };
    const vc = await VoCongPack.load();
    const { skills: skillDb } = JSON.parse(await fs.readFile(new URL('../assets/web/skill/skills.json', import.meta.url), 'utf8'));
    const chr = JSON.parse(await fs.readFile(new URL('../assets/data/char.json', import.meta.url), 'utf8'));
    const makeWorld = (hp = 35) => {
      const w = Object.create(World.prototype);
      w.P = { vc, skillDb };
      w.hero = { sex: 'm', start: { str: 20, dex: 20, vit: 20, eng: 20 }, skills: {}, equip: { Mantle: { k: 'mantle:gold:3484' } } };
      w.player = { kind: 'hero', hp, hpMax: 100, res: { fire: 0, phys: 0 }, def: 0, fatalStrikeResist: 0, fromSeries: {}, buffs: new Map() };
      w.time = 100; w.hao = [0, 0]; w.dev = {}; w.quaiVC = { hieuUngToiDa: 0 };
      w.text = () => {}; w.refreshStats = () => { w.player.fatalStrikeResist = heroStats(w.hero, chr, skillB(w.hero, skillDb, '', w.player.buffs)).fatalStrikeResist; }; w.giatHero = () => {};
      w.refreshStats();
      return w;
    };
    const mob = () => ({ kind: 'mob', alive: true, ar: 100, dmg: [10, 10], vc: { he: 'fire' } });
    const strike = (w, id, lv, once = {}) => w.misHitHero({ src: { who: mob(), id, lv, root: 148, once } });
    Math.random = () => 0;
    const rescue = makeWorld();
    strike(rescue, 148, 1);
    assert.equal(rescue.player.hp, 19);
    assert.ok(rescue.player.buffs.has(993));
    const root = makeWorld();
    strike(root, 192, 1);
    assert.equal(root.player.hp, 25);
    assert.equal(root.player.buffs.has(993), false);
    const baseOnly = makeWorld(34);
    strike(baseOnly, 148, 1);
    assert.equal(baseOnly.player.hp, 18);
    assert.equal(baseOnly.player.buffs.has(993), false);
    const blocked = makeWorld();
    blocked.player.blockRate = 100;
    strike(blocked, 148, 1);
    assert.equal(blocked.player.hp, 35);
    assert.equal(blocked.player.buffs.has(993), false);
    const once = makeWorld(), token = {};
    strike(once, 148, 1, token);
    assert.equal(once.player.hp, 19);
    strike(once, 148, 1, token);
    assert.equal(once.player.hp, 19);
    const active993 = makeWorld(), directOnce = {};
    strike(active993, 148, 1);
    const activeBuff = active993.player.buffs.get(993);
    active993.player.hp = 50;
    assert.ok(activeBuff);
    active993.time = 100;
    assert.equal(activeBuff.attrs.block_rate[0], 100);
    const directMob = mob(); directMob.vc.he = 'cold';
    let coldCount = 0, reflectCount = 0;
    active993.heroCham = () => { coldCount++; };
    active993.phanDon = (_q, _d, he) => { if (he === 'cold') reflectCount++; };
    active993.misHitHero({ src: { who: directMob, id: 88, lv: 1, once: directOnce } });
    assert.equal(active993.player.hp, 50);
    assert.equal(coldCount, 0);
    assert.equal(reflectCount, 0);
    assert.equal(directOnce.done, true);
    active993.time = activeBuff.until;
    active993.misHitHero({ src: { who: directMob, id: 88, lv: 1, once: directOnce } });
    assert.equal(active993.player.hp, 50);
    assert.equal(coldCount, 0);
    assert.equal(reflectCount, 0);
    const freshOnce = {};
    active993.misHitHero({ src: { who: directMob, id: 88, lv: 1, once: freshOnce } });
    assert.equal(active993.player.hp, 40);
    assert.equal(coldCount, 1);
    assert.equal(reflectCount, 1);
    assert.equal(freshOnce.done, true);
    const skill148 = makeWorld();
    strike(skill148, 148, 1);
    skill148.player.hp = 50;
    assert.equal(skill148.player.buffs.get(993).attrs.block_rate[0], 100);
    strike(skill148, 148, 1);
    assert.equal(skill148.player.hp, 30);
    const buffed = makeWorld();
    buffed.buffOn(281, 21);
    assert.ok(buffed.player.buffs.has(281));
    strike(buffed, 148, 1);
    assert.equal(buffed.player.hp, 21);
    const expired = makeWorld();
    expired.buffOn(281, 21);
    expired.time = expired.player.buffs.get(281).until;
    expired.xoayVong = expired.vongCapNhat = expired.vongKiem = () => {};
    expired.vcUpdate(0);
    assert.equal(expired.player.buffs.has(281), false);
    assert.equal(expired.player.fatalStrikeResist, 0);
    strike(expired, 148, 1);
    assert.equal(expired.player.hp, 19);
  } finally { Math.random = originalRandom; globalThis.fetch = originalFetch; }
});

test('mantle995Endpoint clips against real GameMap grid and rejects invalid starts', async () => {
  const { GameMap } = await import('../src/game/map.js');
  const { mantle995Endpoint } = await import('../src/game/vocong.js');
  const makeMap = () => {
    const map = Object.create(GameMap.prototype);
    map.cw = map.ch = 32;
    map.gw = 30; map.gh = 20;
    map.grid = new Uint8Array(map.gw * map.gh).fill(1);
    map.comp = new Int32Array(map.grid.length).fill(0);
    return map;
  };
  const map = makeMap();
  const xCap = mantle995Endpoint(map, 320, 320, 1000, 320);
  const yCap = mantle995Endpoint(map, 320, 320, 320, 1000);
  assert.ok(Math.abs(xCap[0] - 638.75) < 1e-9);
  assert.ok(Math.abs(yCap[1] - 479.375) < 1e-9);
  assert.equal(mantle995Endpoint(map, 320, 320, 320 + 15, 320), null);
  assert.equal(mantle995Endpoint(map, NaN, 320, 1000, 320), null);
  map.grid[10 * map.gw + 10] = 0;
  assert.equal(mantle995Endpoint(map, 320, 320, 1000, 320), null);

  const blocked = makeMap();
  for (let y = 0; y < blocked.gh; y++) blocked.grid[y * blocked.gw + 12] = 0;
  const clipped = mantle995Endpoint(blocked, 320, 320, 1000, 320);
  assert.ok(clipped);
  assert.ok(clipped[0] < 12 * blocked.cw);
  assert.equal(blocked.clear(320, 320, ...clipped), true);

  const invalidRegion = makeMap();
  invalidRegion.comp.fill(-1);
  assert.equal(mantle995Endpoint(invalidRegion, 320, 320, 1000, 320, true), null);
});


test('995 point cast waits one tick and revalidates before moving', async () => {
  const { World } = await import('../src/game/world.js');
  const { GameMap } = await import('../src/game/map.js');
  const { VoCongPack } = await import('../src/game/vocong.js');
  const { execFileSync } = await import('node:child_process');
  const fetchAsset = globalThis.fetch;
  let vc;
  try {
    globalThis.fetch = async (path) => {
      const response = await fetchAsset(path);
      if (path === 'assets/web/vocong/vocong.json' && response.status === 404) return new Response(execFileSync('git', ['show', 'HEAD:assets/web/vocong/vocong.json'], { cwd: new URL('../', import.meta.url) }));
      return response;
    };
    vc = await VoCongPack.load();
  } finally { globalThis.fetch = fetchAsset; }
  const { skills: skillDb } = JSON.parse(await fs.readFile(new URL('../assets/web/skill/skills.json', import.meta.url), 'utf8'));
  const makeWorld = () => {
    const map = Object.assign(Object.create(GameMap.prototype), { cw: 32, ch: 32, gw: 30, gh: 20, grid: new Uint8Array(600).fill(1), comp: new Int32Array(600) });
    return Object.assign(Object.create(World.prototype), {
      P: { vc, skillDb }, map, zone: {}, vcOpen: true, time: 100,
      hero: { skills: {995: 9} }, player: { x: 320, y: 320, hp: 100, mp: 100, buffs: new Map(), cd: {}, act: 'stand', attack: 'Magic' },
      refreshStats() {}, xoayVong() {}, vongCapNhat() {},
    });
  };
  const w = makeWorld();
  assert.equal(w.castAt(995, null, 700, 320), false);
  w.buffOn(997, 1);
  assert.equal(w.skLv(995), 1);
  assert.deepEqual(w.skCan(995), { ok: true });
  assert.equal(w.castAt(995, { alive: true, x: 320, y: 500 }, 700, 320), true);
  assert.equal(w.castAt(995, null, 700, 320), false);
  w.time = 100 + 1 / 36; w.vcUpdate(0);
  assert.deepEqual([w.player.x, w.player.y], [320, 320]);
  for (let y = 0; y < w.map.gh; y++) w.map.grid[y * w.map.gw + 12] = 0;
  w.time = 100 + 1 / 18; w.vcUpdate(0);
  assert.ok(w.player.x > 335 && w.player.x < 384);
  assert.equal(w.player.y, 320);
  assert.deepEqual(w.hero.skills, {995: 9});
  for (const stop of [
    v => { v.player.hp = 0; }, v => { v.player.stunUntil = 101; },
    v => { v.zone = {}; }, v => { v.map = makeWorld().map; },
    v => v.buffOn(997, 1), v => { v.time = 104; }, v => { v.player.goal = [500, 320]; },
  ]) {
    const v = makeWorld(); v.buffOn(997, 1);
    assert.equal(v.castAt(995, null, 700, 320), true);
    stop(v); v.time += 1 / 18; v.vcUpdate(0);
    assert.deepEqual([v.player.x, v.player.y], [320, 320]);
    assert.equal(v.player._mantle995Pending, null);
  }
});

test('native heavy 998 doubles only eligible missile 88 physical and cold damage', async () => {
  const { World } = await import('../src/game/world.js');
  const { heroStats } = await import('../src/game/rules.js');
  const { equipStats } = await import('../src/game/itemdb.js');
  const { VoCongPack } = await import('../src/game/vocong.js');
  const originalFetch = globalThis.fetch, originalRandom = Math.random;
  const { execFileSync } = await import('node:child_process');
  try {
    globalThis.fetch = async (path) => {
      const response = await originalFetch(path);
      if (path === 'assets/web/vocong/vocong.json' && response.status === 404) return new Response(execFileSync('git', ['show', 'HEAD:assets/web/vocong/vocong.json'], { cwd: new URL('../', import.meta.url) }));
      if (path === 'src/game/phi-phong-skills.json' && response.status === 404) return new Response(await fs.readFile(new URL('../src/game/phi-phong-skills.json', import.meta.url)));
      return response;
    };
    const vc = await VoCongPack.load();
    const { skills: skillDb } = JSON.parse(await fs.readFile(new URL('../assets/web/skill/skills.json', import.meta.url), 'utf8'));
    const chr = JSON.parse(await fs.readFile(new URL('../assets/data/char.json', import.meta.url), 'utf8'));
    const makeWorld = () => {
      const w = Object.create(World.prototype);
      w.P = { vc, skillDb }; w.hero = { sex: 'm', start: { str: 20, dex: 20, vit: 20, eng: 20 }, skills: {}, equip: { Mantle: { k: 'mantle:gold:3491' } } };
      w.player = { kind: 'hero', hp: 20, hpMax: 100, dmg: [20, 20], def: 0, buffs: new Map(), elem: {}, enh: {}, vsSeries: {} };
      w.map = { key: 'field' };
      w.time = 100; w.hao = [0, 0]; w.dev = {}; w.mobs = []; w.quaiVC = { hieuUngToiDa: 0 };
      w.text = () => {}; w.refreshStats = () => {};
      return w;
    };
    const statsHero = makeWorld().hero;
    const mantleHeavyRate = heroStats(statsHero, chr, equipStats(statsHero)).mantleHeavyRate;
    assert.equal(mantleHeavyRate, 6);
    const hit = (w, { id = 88, root = 88, depth = 0, k = vc.sk(88) } = {}) => {
      w.mis = []; w.emit(id, 1, k, { x: 0, y: 0, root, depth, who: null });
      const m = w.mis[0]; assert.equal(m.d, vc.mi(3));
      const mob = { kind: 'mob', alive: true, hp: 10000, def: 0, res: { phys: 50, cold: 25, poison: 0 }, series: -1 };
      let result; w.hit = (_src, _dst, dmg) => { result = dmg; };
      w.misHit(m, mob);
      assert.equal(mob.poison, undefined);
      return result;
    };
    Math.random = () => 0;
    const active = makeWorld();
    assert.equal(active.trigMantleRescue(25, 20, 25), true);
    Math.random = () => 0.5; // Isolate heavy from skill 88's 15% critical roll.
    const normal = hit(makeWorld()), boosted = hit(active);
    assert.ok(normal.cold > 0);
    assert.equal(boosted.cold, normal.cold * 2);
    assert.equal(boosted.v, Math.floor((18 + normal.cold) * 2));
    assert.equal(normal.v, Math.floor(18 + normal.cold));
    const roll = (r) => { const rolls = [r]; Math.random = () => rolls.shift() ?? 0.5; };
    const gearOnly = makeWorld();
    gearOnly.player.mantleHeavyRate = mantleHeavyRate;
    roll(0.06);
    assert.deepEqual(hit(gearOnly), normal);
    roll(0.05999);
    assert.deepEqual(hit(gearOnly), boosted);
    // If gear is invalid/ineligible, the first RNG draw can be the critical roll.
    // Compare the cold lane, which critical does not change.
    roll(0.05999);
    assert.equal(hit(gearOnly, { depth: 1 }).cold, normal.cold);
    for (const mantle of [null, { k: 'mantle:gold:3491', ben: 0 }, { k: 'mantle:gold:3491', het: 1 }]) {
      gearOnly.hero.equip.Mantle = mantle; // Keep cached rate to exercise impact-time guards.
      roll(0.05999);
      assert.equal(hit(gearOnly).cold, normal.cold);
    }
    Math.random = () => 0.5;
    assert.deepEqual(hit(active, { root: 77 }), normal);
    assert.deepEqual(hit(active, { depth: 1 }), normal);
    active.time = active.player.buffs.get(998).until;
    assert.deepEqual(hit(active), normal);
    active.time = 100;
    active.hero.equip.Mantle = null;
    assert.deepEqual(hit(active), boosted); // Existing 998 still works without equipped Mantle.
  } finally { globalThis.fetch = originalFetch; Math.random = originalRandom; }
});
