import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import * as rules from './src/game/rules.js';
import * as combat from './src/game/vocong.js';
const { installVoCong, VoCongPack, suaVoCong, noiCapChieu } = { ...rules, ...combat };
const require = createRequire(import.meta.url);
const skills = require('./assets/web/skill/skills.json');
const skillDb = noiCapChieu(suaVoCong(skills.skills));
const vc = new VoCongPack('', require('./assets/web/vocong/vocong.json'));
vc.warm = () => {};
class World {}
installVoCong(World);
const hero = { fac: 13, facKey: 'yangmen', skills: {}, equip: {} };
const player = { x: 0, y: 0, hp: 73, hpMax: 137, mp: 100, buffs: new Map(), dmg: [1000, 1000], ar: 10000, vsSeries: {}, elem: {}, elemMagic: {} };
const world = Object.assign(new World(), {
  time: 0, hero, player, P: { skillDb, vc, audio: { play() {} } },
  xoayVong(){},vongCapNhat(){},vongKiem(){},riding(){return false}, mobs: [], missiles: [], fx: [], emit() {}, text() {}, refreshStats() {},
});
const random = Math.random;
try {
  Math.random = () => 0;
  function damage(wk,level) {
    const id=wk===104?1766:1767; hero.skills[id]=1; world.wk=wk;
    const s=world.skDef(id),A=combat.lvAttrs(s,1),src={id,root:id,lv:1},enemy={def:0,series:0,res:{},buffs:new Map()};
    hero.skills[1768] = level;
    const hand = world.handDamage(id);
    const hit = world.skDamage(s, A, src, enemy);
    const value = typeof hit === 'number' ? hit : hit.v ?? hit.dmg ?? hit.damage ?? hit[0];
    assert(value > 0 && hand[0] > 0, `invalid damage ${JSON.stringify({ hand, hit })}`);
    console.log(wk,level,hand,value);
    return [...hand, value];
  }
  const bow = damage(104, 0);
  damage(104, 1).forEach((v, i) => assert(v > bow[i], `1768 wk104 damage index ${i}`));
  assert.deepEqual(damage(3, 1), damage(3, 0), '1768 must not boost wk3');
  const casts = [];
  world.trigCast = id => casts.push(id);
  world.buffOn(1790, 1);
  const pulse = player.buffs.get(1790);
  const tick = combat.TICK ?? rules.TICK ?? 1 / 18;
  const pulseId = pulse.pulseSkill >> 8;
  assert(pulseId > 0);
  assert.equal(pulse.pulseStep, 7 * tick);
  world.trigAuto('autoattackskill');
  assert.deepEqual(casts, [], '1790 must not proc on hit');
  for (let i = 1; i <= 14; i++) {
    world.time = i * tick;
    world.vcUpdate(tick);
    assert.deepEqual(casts, Array(Math.floor(i / 7)).fill(pulseId), `1790 tick ${i}`);
  }
  player.buffs.clear();
  const capacity = player.hpMax * 2;
  function apply() {
    world.buffOn(1791, 1);
    const shield = player.buffs.get(1791);
    assert.equal(shield.lifeShield, capacity);
    assert(shield.until > world.time);
    return shield;
  }
  const shield = apply();
  assert.equal(world.shieldTake(30), 0);
  assert.equal(shield.lifeShield, capacity - 30);
  assert.equal(world.shieldTake(capacity), 30);
  assert.equal(shield.lifeShield, 0);
  assert.equal(world.shieldTake(9), 9);
  assert.equal(player.mp, 100);
  const renewed = apply();
  assert.equal(world.shieldTake(1), 0);
  world.time = renewed.until;
  assert.equal(world.shieldTake(21), 21);
  assert.equal(renewed.lifeShield, capacity - 1);
  apply();
  assert.equal(world.shieldTake(capacity), 0);
  assert.equal(player.mp, 100);
  console.log('Yangmen gameplay OK');
} finally {
  Math.random = random;
}
assert(!player.buffs.has(1791));
world.vcOpen=true;player.cd={};player.mp=10000;player.st=10000;
const ids=skills.factions.find(f=>f.key==='yangmen').skills;
assert.equal(ids.length,20);
for(const id of ids){hero.skills[id]=1;const s=skillDb[id];for(const wk of [104,3]){world.wk=wk;world.riding=()=>true;const c=world.skCan(id,false);assert.equal(!!c.ok,s.eqt===-2||s.eqt===wk,`${id} ${wk}: ${c.why}`)}}
world.riding=()=>false;assert.equal(world.skCan(1770).horse,2);
world.buffOn(1773,1);let B=combat.skillB({...hero,skills:{}},skillDb,104,player.buffs);assert.equal(B.lifeRegenPct,2);assert.equal(B.sorb,3);
const {installTkBot}=await import('./src/game/tkbot.js');installTkBot(World);world.tk={};world.giaiXau=()=>0;world.buffOn(1772,1);
try{ Math.random=()=>0;world.tkBuaMinh(42,1);assert(!player.tkBua?.length);Math.random=()=>.99;world.tkBuaMinh(42,1);assert.equal(player.tkBua[0].id,42);
Math.random=()=>0;player.buffs.set(998,{until:world.time+10,attrs:{enhancehit_rate:[100,10,0]}});
const hit=()=>world.skDamage(skillDb[1767],{physicsenhance_p:[0,0,0]},{id:1767,root:1767},{def:0,res:{}},true);hero.skills[1779]=0;const h0=hit();hero.skills[1779]=1;const h1=hit();assert.equal(h0.v,2000);assert.equal(h1.v,2020);assert.equal(h1.hurt,h0.hurt+1);console.log('Equipment, horse, recovery, curse, heavy OK',h0.v,h1.v);
}finally{Math.random=random}
