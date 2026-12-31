import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const json=path=>JSON.parse(readFileSync(`${process.cwd()}/${path}`,'utf8'));
const {skills}=json('assets/web/skill/skills.json');
assert.ok(skills?.[1980],'Missing catalog: assets/web/skill/skills.json skills[1980]');
const game='file://'+process.cwd()+'/src/game/';
const {World}=await import(game+'world.js');
const {VoCongPack,lvAttrs,skillB,suaVoCong}=await import(game+'vocong.js');
const {noiCapChieu}=await import(game+'rules.js');
const db=noiCapChieu(suaVoCong(skills));
const data=json('assets/web/vocong/vocong.json');
const original275=structuredClone(data.mi[275]);
const pack=new VoCongPack('',data);
const missile=id=>pack.mi(pack.sk(id).mis);
for(const [id,event,child] of [[1978,'start',1988],[1965,'fly',1966]]) {
  assert.equal(db[id].sub[event],child);
  assert.equal(pack.sk(id).ev[event],child);
}
assert.ok(original275);
assert.deepEqual(pack.mi(275),original275);
assert.notEqual(missile(1988),pack.mi(275));
for(const [id,r] of [[1988,5],[1983,3],[1985,3],[1992,3]]) {
  const {colR,dmgR}=missile(id);
  assert.deepEqual([colR,dmgR],[r,r],`missile range ${id}`);
}
assert.equal(lvAttrs(db[1985],20).skill_attackradius[0],200);
assert.equal(lvAttrs(db[1992],20).skill_attackradius[0],120);

const noop=()=>{}, zero=()=>0, one=()=>1;
function world(skills){
  return Object.assign(Object.create(World.prototype),{
    P:{skillDb:db,vc:pack},time:0,hero:{fac:11,facKey:'wuhuntang',skills,equip:{}},
    player:{x:0,y:0,hp:100,maxHp:1000,hpMax:1000,mp:100,maxMp:1000,mpMax:1000,dmg:[100,100],ar:10000,crit:0,elem:{},elemMagic:{},enh:{},buffs:new Map(),tkBua:[],cd:{}},
    mobs:[],enemies:[],missiles:[],mis:[],traps:[],zones:[],effects:[],pets:[],npcs:[],projectiles:[],summons:[],
    mobRes:zero,serK:one,noiK:one,kyK:one,hoaK:one,
    xoayVong:noop,vongCapNhat:noop,vongKiem:noop,refreshStats:noop,riding:()=>false,fx:noop,float:noop,text:noop,sound:noop,log:noop,recalc:noop,updateStats:noop,
  });
}
for(const wk of [7,8]) {
  assert.equal(skillB(world({1980:20}).hero,db,wk).atkSpeed,31,`1980 wk=${wk}`);
  assert.equal(skillB(world({}).hero,db,wk).atkSpeed,0,`unlearned wk=${wk}`);
}
for(const [id,cost] of [[1965,4],[1977,2],[1982,1]]) {
  const w=world({[id]:20}),p=w.player;
  p.vhRage=cost-1;
  assert.equal(w.castPay(id,20),false,`insufficient rage ${id}`);
  assert.equal(p.vhRage,cost-1);
  assert.equal(p.mp,100);
  p.vhRage=cost;
  assert.equal(w.castPay(id,20),true,`rage ${id}`);
  assert.equal(p.vhRage,0);
}
for(const learned of [true,false]) {
  const w=world(learned?{1982:20,1984:20}:{1982:20}),p=w.player;
  function advance(tick){
    const dt=tick/18-w.time;
    w.time=tick/18;
    w.vcUpdate(dt);
  }
  const drug={mp:[10,1]};
  p.stunUntil=1;
  w.buffOn(1982,20);
  assert.equal(p.stunUntil,1,'1982 must not cleanse stun');
  assert.equal(w.giaiXau(),0);
  const lock=p.buffs.get(1982).lockUntil;
  assert.equal(Math.round(lock*18),58);
  assert.equal(Math.round(p.vhNoDrugUntil*18),48);
  assert.equal(w.drink(drug),false);
  advance(47);
  assert.equal(w.drink(drug),false);
  assert.ok(!p.potMp);
  advance(49);
  assert.ok(w.time<lock);
  assert.equal(w.drink(drug),true);
  advance(57);
  assert.equal(p.hp,100);
  advance(58);
  assert.equal(p.hp,learned?600:100,`expiry heal: learned 1984=${learned}`);
  advance(59);
  assert.equal(p.hp,learned?600:100,'no repeated heal');
}
console.log('Vu Hon JX-Nim gameplay OK');
