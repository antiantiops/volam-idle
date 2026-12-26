import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { World } from '../src/game/world.js';
import { buaAm } from '../src/game/tkbot.js';
import { lvAttrs } from '../src/game/vocong.js';
import { skillTipHtml } from '../src/game/skilltip.js';

const db = JSON.parse(readFileSync(new URL('../assets/web/skill/skills.json', import.meta.url))).skills;

const vc = JSON.parse(readFileSync(new URL('../assets/web/vocong/vocong.json', import.meta.url)));

function makeWorld(skStub = () => ({})) {
  const w = Object.create(World.prototype);
  const player = {
    kind: 'hero', alive: true, hp: 1000, hpMax: 1000, mp: 100, mpMax: 100,
    x: 100, y: 100, act: 'stand', buffs: new Map(), dmg: [0, 0],
    elem: {}, elemMagic: {}, vsSeries: {}, crit: 0, enh: {}, tkBua: null,
  };
  Object.assign(w, {
    map: { key: 'field' },
    hero: { lvl: 90, fac: 10, facKey: 'huashan', series: 2, skills: { 1380: 1, 1384: 1 } },
    player,
    dev: {},
    tk: { phe: 0, bots: new Map(), nguoi: new Map() },
    P: { skillDb: db, vc: { sk: skStub, mi: () => null, sound: () => null, warm() {} }, audio: { play() {}, missile() {} } },
    time: 0,
    mis: [],
    vfx: [],
    text() {},
    trigAuto() {},
    vfxAt() {},
    misSnd() {},
  });
  return w;
}

const dmgSkill = { id: 1372, phys: 0, melee: 0, series: -1, target: { enemy: 1 } };
const target = { kind: 'mob', alive: true, series: 2, res: { phys: 0 }, curse: [] };
const fixedAttrs = (v) => ({ physicsdamage_v: [v, 0, v] });

// 1. #1380 rank 1 local active tkBua reduces 100 -> 95 until 1s; missing/expired/unrelated leaves 100
{
  const w = makeWorld();
  const src = { id: 1372, root: 1372, lv: 1 };
  assert.equal(w.skDamage(dmgSkill, fixedAttrs(100), src, target).v, 100);

  w.tkBuaMinh(1380, 1);
  assert.equal(w.skDamage(dmgSkill, fixedAttrs(100), src, target).v, 95);
  w.time = 0.5;
  assert.equal(w.skDamage(dmgSkill, fixedAttrs(100), src, target).v, 95);
  w.time = 1;
  assert.equal(w.skDamage(dmgSkill, fixedAttrs(100), src, target).v, 100);

  const attrs = { skill_enhance: [-50, 18, 0] };
  assert.deepEqual(buaAm(attrs, 9999), {});
  w.player.tkBua = [{ id: 9999, lv: 1, attrs, until: 10 }];
  assert.equal(w.skDamage(dmgSkill, fixedAttrs(100), src, target).v, 100);
}

// 2. #1380 Curse same skill refreshes, does not stack
{
  const w = makeWorld();
  const src = { id: 1372, root: 1372, lv: 1 };
  w.tkBuaMinh(1380, 1);
  w.time = 0.5;
  w.tkBuaMinh(1380, 1);
  assert.equal(w.player.tkBua.filter((c) => c.id === 1380).length, 1);
  w.time = 1.2;
  assert.equal(w.skDamage(dmgSkill, fixedAttrs(100), src, target).v, 95);

  const mob = { kind: 'mob', alive: true, curse: [] };
  const a1380 = lvAttrs(db[1380], 1);
  w.time = 0;
  w.curseOn(mob, 1380, 1, a1380);
  w.time = 0.5;
  w.curseOn(mob, 1380, 1, a1380);
  assert.equal(mob.curse.filter((c) => c.id === 1380).length, 1);
  assert.ok(mob.curse[0].until > 1);
}

// 3. #1380 rank 20 factor 0.15 on 1000
{
  const w = makeWorld();
  w.tkBuaMinh(1380, 20);
  const v = w.skDamage(dmgSkill, fixedAttrs(1000), { id: 1372, root: 1372, lv: 1 }, target).v;
  assert.equal(v, 150);
  // Synthetic overcap attribute; checkout catalog itself stops at -85%.
  w.player.tkBua[0].attrs.skill_enhance = [-135, 18, -1];
  assert.equal(w.skDamage(dmgSkill, fixedAttrs(1000), { id: 1372, root: 1372, lv: 1 }, target).v, 1);
}

// 4. Bot attacker src.ptA.tkb reduces via its curse; remote src.tkA.ref does not inherit hero tkBua
{
  const w = makeWorld();
  w.tkBuaMinh(1380, 1);
  const botSrc = { id: 1372, root: 1372, lv: 1, ptA: { tkb: 7, curse: [{ id: 1380, until: 10, attrs: { skill_enhance: [-5, 18, 0] } }] } };
  assert.equal(w.skDamage(dmgSkill, fixedAttrs(100), botSrc, target).v, 95);

  const remoteSrc = { id: 1372, root: 1372, lv: 1, tkA: { phe: 1, ref: 'enemy1' } };
  assert.equal(w.skDamage(dmgSkill, fixedAttrs(100), remoteSrc, target).v, 100);
}

test('1380 reduces mob skill hits and newly applied skill poison', (t) => {
  t.mock.method(Math, 'random', () => 0.5);
  const w = makeWorld(), mob = { kind: 'mob', ar: 100, dmg: [100, 100], vc: { id: 1372, he: 'phys' } };
  Object.assign(w.player, { def: 0, res: { phys: 0 } });
  Object.assign(w, { quaiVC: {}, guard() {}, phanDon() {} });
  const hits = [];
  w.hit = (_, __, hit) => hits.push(hit.v);
  const src = { id: 1372, root: 1372, lv: 1 };
  const poison = () => w.poisonOf(dmgSkill, { poisondamage_v: [100, 54, 9] }, src);
  const previous = poison();
  w.misHitHero({ src: { ...src, who: mob } });
  w.curseOn(mob, 1380, 1, lvAttrs(db[1380], 1));
  w.tkBuaMinh(1380, 1);
  w.misHitHero({ src: { ...src, who: mob } });
  assert.equal(poison().v, 95);
  assert.equal(previous.v, 100);
  w.time = 1;
  w.misHitHero({ src: { ...src, who: mob } });
  assert.deepEqual(hits, [100, 95, 100]);
});

test('PvP sender and receiver carry the 1380 debuff without direct damage', () => {
  const sender = makeWorld(), receiver = makeWorld();
  sender.tkAnToan = receiver.tkAnToan = () => false;
  receiver.tkGhiDon = () => {};
  sender.tk.danhNguoi = (name, damage, _, st) => {
    assert.equal(name, 'target');
    assert.equal(damage.v, 0);
    assert.deepEqual(st, { bua: [1380, 1] });
    receiver.tkTrungThang({ v: damage.v, st, ref: 'attacker' });
  };
  sender.tkTrungNguoi({ src: { id: 1380, lv: 1 } }, { tkn: 'target', alive: true, tkPhe: 1 });
  const [curse] = receiver.player.tkBua;
  assert.equal(curse.until, 1);
  assert.deepEqual(curse.attrs.fastwalkrun_p, [-5, 18, 0]);
  assert.deepEqual(curse.attrs.skill_enhance, [-5, 18, -1]);
  assert.equal(receiver.player.hp, 1000);
});

// 5. Tooltip check for #1380
{
  const tip = {
    colors: { White: [255, 255, 255], Yellow: [255, 255, 0], Red: [255, 0, 0], Blue: [80, 160, 255] },
    str: {
      G_S_WATER: 'hệ Thủy',
      G_SkillList_6: 'Đẳng cấp yêu cầu: %d',
      G_Skills_37: 'Đẳng cấp hiện thời: %d',
      G_Skills_41: 'Hạn chế vũ khí: ',
      G_Skills_44: 'Đẳng cấp tiếp theo',
      G_Skills_45: 'Tiêu hao nội lực: %d',
      G_Skills_48: 'Phạm vi hiệu quả: %d',
      G_Skills_51: 'Tầng thứ 1: ',
      G_Skills_52: 'Tầng thứ 2: ',
      G_Skills_75: 'Ngũ hành tương khắc: %d%%',
      G_ITEM_22: ' [cấp %d]',
    },
    desc: { 1380: 'Ma Vân' },
    attrib: {},
    weapon: { 0: 'Kiếm' },
    magic: { colddamage_v: 'Băng sát: #d1- - #d3- điểm' },
    box: {},
  };
  const { html: out } = skillTipHtml(tip, db, 1380, 0, { heroLvl: 90 });
  assert.ok(out.includes('Khí Tông'), 'tooltip mentions Khí Tông');
  assert.ok(out.includes('Vô Cực Kiếm Khí'), 'tooltip mentions Vô Cực Kiếm Khí');
  assert.ok(out.includes('Băng sát'), 'tooltip mentions Băng sát');
  assert.ok(/giảm công kích/i.test(out), 'tooltip mentions giảm công kích');
}

test('1384 detonates only the active nearby local 1380 zone, once', () => {
  const w = makeWorld((id) => vc.sk[id]);
  w.P.vc.mi = (id) => vc.mi[id];
  const cast = { x: 100, y: 100, pt: [100, 100] };
  w.fire(1380, 1, { ...cast, root: 1380 });
  const zone = w.mis.find((m) => m.src.id === 1380);
  assert.ok(zone, 'cast creates a real 1380 projectile');
  const excluded = [
    { ...zone, x: 300 },
    { ...zone, t: zone.life },
    { ...zone, t: -1 },
    { ...zone, src: { ...zone.src, tkA: { ref: 'remote' } } },
  ];
  w.mis.push(...excluded);
  const dispatched = [];
  const fire = w.fire.bind(w);
  w.fire = (id, lv, o) => { dispatched.push(id); return fire(id, lv, o); };
  w.fire(1384, 1, { ...cast, root: 1384, tkA: { ref: 'remote' } });
  assert.ok(!zone.done);
  w.fire(1384, 1, { ...cast, root: 1384 });
  w.fire(1384, 1, { ...cast, root: 1384 });
  assert.ok(zone.done);
  assert.ok(excluded.every((m) => !m.done));
  assert.equal(dispatched.filter((id) => id === 1411).length, 1);
  assert.ok(w.mis.some((m) => m.src.id === 1411));
});
